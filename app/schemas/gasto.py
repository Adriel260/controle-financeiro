from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class GastoCreate(BaseModel):
    descricao: str = Field(
        min_length=3,
        max_length=200
    )

    valor: Decimal = Field(
        gt=0,
        decimal_places=2
    )

    data: date

    categoria: str = Field(
        min_length=2,
        max_length=100
    )

    origem: Literal["casa", "oficina"]

    forma_pagamento: str | None = Field(
        default=None,
        max_length=50
    )

    observacao: str | None = Field(
        default=None,
        max_length=500
    )


class GastoResponse(GastoCreate):
    id: int

    model_config = ConfigDict(from_attributes=True)
