from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_serializer


class TotaisMensaisResponse(BaseModel):
    total_receitas: Decimal = Field(description="Receitas efetivamente recebidas no mês.")
    total_gastos: Decimal = Field(description="Gastos registrados no mês.")
    saldo_mes: Decimal = Field(
        description=(
            "Diferença entre as receitas recebidas e os gastos do mês; "
            "não representa lucro nem saldo bancário."
        )
    )

    @field_serializer(
        "total_receitas",
        "total_gastos",
        "saldo_mes",
        when_used="json",
    )
    def serializar_valor_monetario(self, valor: Decimal) -> str:
        return f"{valor:.2f}"


class SerieMensalResponse(TotaisMensaisResponse):
    ano: int
    mes: int


class ResumoFinanceiroResponse(TotaisMensaisResponse):
    ano: int
    mes: int
    origem: Literal["casa", "oficina"] | None
    serie_mensal: list[SerieMensalResponse]
