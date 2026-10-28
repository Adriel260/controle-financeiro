from datetime import date
from decimal import Decimal

from sqlalchemy import Integer, Numeric, cast, extract, func, literal, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.gasto import Gasto
from app.models.receita import Receita


def deslocar_mes(ano: int, mes: int, deslocamento: int) -> tuple[int, int]:
    indice = (ano - 1) * 12 + (mes - 1) + deslocamento
    ano_resultado, mes_zero_based = divmod(indice, 12)
    return ano_resultado + 1, mes_zero_based + 1


async def _somar_por_mes(
    session: AsyncSession,
    modelo: type[Receita] | type[Gasto],
    inicio: date,
    fim: date | None,
    origem: str | None,
) -> dict[tuple[int, int], Decimal]:
    ano_expr = cast(extract("year", modelo.data), Integer)
    mes_expr = cast(extract("month", modelo.data), Integer)
    total_expr = func.coalesce(
        func.sum(modelo.valor),
        literal(Decimal("0.00"), type_=Numeric(12, 2)),
    )
    consulta = (
        select(
            ano_expr.label("ano"),
            mes_expr.label("mes"),
            total_expr.label("total"),
        )
        .where(modelo.data >= inicio)
        .group_by(ano_expr, mes_expr)
    )
    if fim is not None:
        consulta = consulta.where(modelo.data < fim)
    if origem is not None:
        consulta = consulta.where(modelo.origem == origem)

    resultado = await session.execute(consulta)
    return {
        (int(ano), int(mes)): total
        for ano, mes, total in resultado.all()
    }


async def obter_resumo_financeiro(
    session: AsyncSession,
    ano: int,
    mes: int,
    origem: str | None,
) -> dict[str, object]:
    ano_inicio, mes_inicio = deslocar_mes(ano, mes, -5)
    ano_fim, mes_fim = deslocar_mes(ano, mes, 1)

    if ano_inicio < 1:
        raise ValueError("Não há seis meses de calendário disponíveis para esse período.")

    inicio = date(ano_inicio, mes_inicio, 1)
    fim = date(ano_fim, mes_fim, 1) if ano_fim <= 9999 else None
    receitas = await _somar_por_mes(session, Receita, inicio, fim, origem)
    gastos = await _somar_por_mes(session, Gasto, inicio, fim, origem)

    serie_mensal = []
    for deslocamento in range(-5, 1):
        ano_mes, mes_mes = deslocar_mes(ano, mes, deslocamento)
        total_receitas = receitas.get((ano_mes, mes_mes), Decimal("0.00"))
        total_gastos = gastos.get((ano_mes, mes_mes), Decimal("0.00"))
        serie_mensal.append(
            {
                "ano": ano_mes,
                "mes": mes_mes,
                "total_receitas": total_receitas,
                "total_gastos": total_gastos,
                "saldo_mes": total_receitas - total_gastos,
            }
        )

    mes_selecionado = serie_mensal[-1]
    return {
        "ano": ano,
        "mes": mes,
        "origem": origem,
        **mes_selecionado,
        "serie_mensal": serie_mensal,
    }
