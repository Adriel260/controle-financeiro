from fastapi import FastAPI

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