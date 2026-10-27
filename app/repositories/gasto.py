from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.gasto import Gasto
from app.schemas.gasto import GastoCreate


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


async def atualizar_gasto(
    session: AsyncSession,
    gasto_id: int,
    dados_atualizados: dict[str, Any],
) -> Gasto | None:
    gasto = await session.get(Gasto, gasto_id)
    if gasto is None:
        return None

    for campo, valor in dados_atualizados.items():
        setattr(gasto, campo, valor)

    await session.flush()
    await session.refresh(gasto)
    return gasto


async def excluir_gasto(session: AsyncSession, gasto_id: int) -> bool:
    gasto = await session.get(Gasto, gasto_id)
    if gasto is None:
        return False

    await session.delete(gasto)
    return True
