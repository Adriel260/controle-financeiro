from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.connection import get_session
from app.schemas.gasto import GastoCreate


app = FastAPI(
    title="Controle Financeiro",
    description="API para controle financeiro pessoal e empresarial",
    version="0.1.0"

)

@app.get ("/")
def pagina_inicial():
    return {
        "mensagem": "API de controle financeiro funcionando!"
   }

@app.post("/gastos", status_code=201)
def criar_gasto(gasto: GastoCreate):
    return{
        "mensagem": "Gasto recebido com sucesso",
        "gasto": gasto
    }

@app.get("/health/database")
async def verificar_banco(
    session: AsyncSession = Depends(get_session),
):
    resultado = await session.execute(text("SELECT 1"))

    return {
        "database": "conectado",
        "resultado": resultado.scalar_one(),
    }