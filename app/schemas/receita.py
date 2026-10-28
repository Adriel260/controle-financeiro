from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_serializer


class ReceitaCreate(BaseModel):
    descricao: str = Field(min_length=3, max_length=200)
    valor: Decimal = Field(gt=0, decimal_places=2)
    data: date = Field(description="Data em que o valor foi efetivamente recebido.")
    categoria: str = Field(min_length=2, max_length=100)
    origem: Literal["casa", "oficina"]
    observacao: str | None = Field(default=None, max_length=500)


class ReceitaResponse(ReceitaCreate):
    id: int

    model_config = ConfigDict(from_attributes=True)

    @field_serializer("valor", when_used="json")
    def serializar_valor(self, valor: Decimal) -> str:
        return f"{valor:.2f}"
