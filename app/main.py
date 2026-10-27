from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.connection import Base, engine, get_session
from app.models.gasto import Gasto
from app.schemas.gasto import GastoCreate, GastoResponse, GastoUpdate

from app.repositories.gasto import (
    atualizar_gasto as atualizar_gasto_repo,
    criar_gasto as salvar_gasto,
    excluir_gasto as excluir_gasto_repo,
    listar_gastos as buscar_gastos,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(
    title="Controle Financeiro",
    description="API para controle financeiro pessoal e empresarial",
    version="0.1.0",
    lifespan=lifespan,
)

@app.get ("/")
def pagina_inicial():
    return {
        "mensagem": "API de controle financeiro funcionando!"
   }

@app.post("/gastos", status_code=201)
async def criar_gasto(
    gasto: GastoCreate,
    session: AsyncSession = Depends(get_session),
):
    try:
        gasto_salvo = await salvar_gasto(session, gasto)
        await session.commit()
    except Exception:
        await session.rollback()
        raise

    return {
        "mensagem": "Gasto salvo com sucesso",
        "id": gasto_salvo.id,
    }


@app.patch("/gastos/{gasto_id}", response_model=GastoResponse, status_code=200)
async def atualizar_gasto(
    gasto_id: int,
    gasto: GastoUpdate,
    session: AsyncSession = Depends(get_session),
):
    try:
        gasto_atualizado = await atualizar_gasto_repo(
            session,
            gasto_id,
            gasto.model_dump(exclude_unset=True),
        )
        if gasto_atualizado is None:
            await session.rollback()
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Gasto não encontrado.",
            )

        await session.commit()
        return gasto_atualizado
    except HTTPException:
        raise
    except Exception:
        await session.rollback()
        raise


@app.delete(
    "/gastos/{gasto_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
async def excluir_gasto(
    gasto_id: int,
    session: AsyncSession = Depends(get_session),
):
    try:
        excluido = await excluir_gasto_repo(session, gasto_id)
        if not excluido:
            await session.rollback()
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Gasto não encontrado.",
            )
        await session.commit()
    except HTTPException:
        raise
    except Exception:
        await session.rollback()
        raise

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/gastos", response_model=list[GastoResponse])
async def listar_gastos(
    session: AsyncSession = Depends(get_session),
):
    return await buscar_gastos(session)

@app.get("/health/database")
async def verificar_banco(
    session: AsyncSession = Depends(get_session),
):
    resultado = await session.execute(text("SELECT 1"))

    return {
        "database": "conectado",
        "resultado": resultado.scalar_one(),
    }
