from sqlalchemy.ext.asyncio import AsyncSession
from app.models.gasto import Gasto
from app.schemas.gasto import GastoCreate
from sqlalchemy import select


async def criar_gasto(
    session: AsyncSession,
    dados_gasto: GastoCreate,
) -> Gasto:
    gasto = Gasto(**dados_gasto.model_dump())

    session.add(gasto)

    await session.flush()
    await session.refresh(gasto)

    return gasto

async def listar_gastos(session: AsyncSession) -> list[Gasto]:
    consulta = select(Gasto).order_by(Gasto.data.desc(), Gasto.id.desc())
    resultado = await session.scalars(consulta)
    return list(resultado.all())