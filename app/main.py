from fastapi import FastAPI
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