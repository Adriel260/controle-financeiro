import { useEffect, useState } from 'react'

type Gasto = {
  id: number
  descricao: string
  valor: string
  origem: 'casa' | 'oficina'
}

type NovoGasto = {
  descricao: string
  valor: string
  data: string
  categoria: string
  origem: 'casa' | 'oficina'
}

function App() {
  const [gastos, setGastos] = useState<Gasto[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  const [novoGasto, setNovoGasto] = useState<NovoGasto>({
    descricao: '',
    valor: '',
    data: '',
    categoria: '',
    origem: 'oficina',
  })

  useEffect(() => {
    const controller = new AbortController()

    async function carregarGastos() {
      try {
        const resposta = await fetch('/api/gastos', {
          signal: controller.signal,
        })

        if (!resposta.ok) {
          throw new Error('Falha ao buscar os gastos')
        }

        const dados: Gasto[] = await resposta.json()
        setGastos(dados)
      } catch {
        if (!controller.signal.aborted) {
          setErro('Não foi possível carregar os gastos.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setCarregando(false)
        }
      }
    }

    void carregarGastos()
    return () => controller.abort()
  }, [])

  const totalGastos = gastos.reduce(
    (soma, gasto) => soma + Number(gasto.valor),
    0
  )

  return (
    <main>
      <h1>Controle Financeiro</h1>
      <p>Acompanhe os gastos da casa e da oficina.</p>

      <section>
  <h2>Registrar gasto</h2>

  <label htmlFor="descricao">Descrição</label>
  <input
    id="descricao"
    type="text"
    minLength={3}
    maxLength={200}
    value={novoGasto.descricao}
    onChange={(evento) =>
      setNovoGasto({
        ...novoGasto,
        descricao: evento.target.value,
      })
    }
  />

  <label htmlFor="valor">Valor</label>
  <input
    id="valor"
    type="number"
    min="0.01"
    step="0.01"
    value={novoGasto.valor}
    onChange={(evento) =>
      setNovoGasto({
        ...novoGasto,
        valor: evento.target.value,
      })
    }
  />
</section>

      <section>
        <h2>Gastos recentes</h2>

        {!carregando && !erro && (
          <p>
            Total de gastos:{' '}
            {totalGastos.toLocaleString('pt-BR', {
              style: 'currency',
              currency: 'BRL',
            })}
          </p>
        )}

        {carregando && <p>Carregando gastos...</p>}
        {erro && <p>{erro}</p>}

        {!carregando && !erro && gastos.length === 0 && (
          <p>Nenhum gasto cadastrado.</p>
        )}

        {!carregando && !erro && gastos.length > 0 && (
          <ul>
            {gastos.map((gasto) => (
              <li key={gasto.id}>
                {gasto.descricao} — R$ {gasto.valor} — {gasto.origem}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

export default App