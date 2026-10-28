from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.receita import Receita
from app.schemas.receita import ReceitaCreate


async def criar_receita(
    session: AsyncSession,
    dados_receita: ReceitaCreate,
) -> Receita:
    receita = Receita(**dados_receita.model_dump())
    session.add(receita)

    await session.flush()
    await session.refresh(receita)
    return receita


async def listar_receitas(session: AsyncSession) -> list[Receita]:
    consulta = select(Receita).order_by(Receita.data.desc(), Receita.id.desc())
    resultado = await session.scalars(consulta)
    return list(resultado.all())
