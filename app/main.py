from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.connection import Base, engine, get_session
from app.models.gasto import Gasto
from app.schemas.gasto import GastoCreate, GastoResponse

from app.repositories.gasto import (
    criar_gasto as salvar_gasto,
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
    gasto_salvo = await salvar_gasto(session, gasto)
    await session.commit()

    return {
        "mensagem": "Gasto salvo com sucesso",
        "id": gasto_salvo.id,
    }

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
