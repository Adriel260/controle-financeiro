from datetime import date
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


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


class GastoUpdate(BaseModel):
    descricao: str | None = Field(default=None, min_length=3, max_length=200)
    valor: Decimal | None = Field(default=None, gt=0, decimal_places=2)
    data: date | None = None
    categoria: str | None = Field(default=None, min_length=2, max_length=100)
    origem: Literal["casa", "oficina"] | None = None
    forma_pagamento: str | None = Field(default=None, max_length=50)
    observacao: str | None = Field(default=None, max_length=500)

    @model_validator(mode="before")
    @classmethod
    def rejeitar_null_nos_campos_obrigatorios(cls, dados: Any) -> Any:
        campos_obrigatorios = ("descricao", "valor", "data", "categoria", "origem")
        if isinstance(dados, dict):
            for campo in campos_obrigatorios:
                if campo in dados and dados[campo] is None:
                    raise ValueError(f"O campo {campo} não pode ser null.")
        return dados


class GastoResponse(GastoCreate):
    id: int

    model_config = ConfigDict(from_attributes=True)
