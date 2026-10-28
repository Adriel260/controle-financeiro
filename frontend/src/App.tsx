import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import './App.css'

type OrigemGasto = 'casa' | 'oficina'
type FiltroOrigem = 'todos' | OrigemGasto

type Gasto = {
  id: number
  descricao: string
  valor: number | string
  data: string
  categoria: string
  origem: OrigemGasto
}

type NovoGasto = Omit<Gasto, 'id' | 'valor'> & { valor: string }

type CategoriaTotal = {
  categoria: string
  centavos: number
  cor: string
}

type TotalMensal = {
  chave: string
  rotulo: string
  centavos: number
}

const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

const CORES_GRAFICO = [
  '#167d62',
  '#e2a23b',
  '#5086c6',
  '#c96d55',
  '#8167bd',
  '#4e9c9a',
  '#b85d87',
  '#7b8794',
]

const formatadorMoeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

function paraCentavos(valor: number | string): number {
  const partes = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(valor).trim())
  if (!partes) return 0

  const [, sinal, reais, decimais = ''] = partes
  const centavos = Number(reais) * 100 + Number((decimais + '00').slice(0, 2))
  return sinal === '-' ? -centavos : centavos
}

function formatarMoeda(centavos: number): string {
  return formatadorMoeda.format(centavos / 100)
}

function chaveDoMes(ano: number, mes: number): string {
  return `${ano}-${String(mes).padStart(2, '0')}`
}

function formatarData(dataIso: string): string {
  const [ano, mes, dia] = dataIso.split('-').map(Number)
  if (!ano || !mes || !dia) return dataIso

  return new Intl.DateTimeFormat('pt-BR').format(new Date(ano, mes - 1, dia))
}

function somarGastos(gastos: Gasto[]): number {
  return gastos.reduce((soma, gasto) => soma + paraCentavos(gasto.valor), 0)
}

function App() {
  const hoje = new Date()
  const [gastos, setGastos] = useState<Gasto[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erroCadastro, setErroCadastro] = useState('')
  const [gastoSalvo, setGastoSalvo] = useState<Gasto | null>(null)
  const [gastoEmEdicaoId, setGastoEmEdicaoId] = useState<number | null>(null)
  const [gastoAtualizado, setGastoAtualizado] = useState(false)
  
  const envioEmAndamento = useRef(false)
  const formularioRef = useRef<HTMLElement | null>(null)

  const [mesSelecionado, setMesSelecionado] = useState(hoje.getMonth() + 1)
  const [anoSelecionado, setAnoSelecionado] = useState(hoje.getFullYear())
  const [filtroOrigem, setFiltroOrigem] = useState<FiltroOrigem>('todos')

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

  const chaveMesSelecionado = chaveDoMes(anoSelecionado, mesSelecionado)

  const anosDisponiveis = useMemo(() => {
    const atual = new Date().getFullYear()
    const anos = new Set(Array.from({ length: 10 }, (_, indice) => atual - indice))

    gastos.forEach((gasto) => {
      const ano = Number(gasto.data.slice(0, 4))
      if (Number.isInteger(ano) && ano > 0) anos.add(ano)
    })

    return [...anos].sort((a, b) => b - a)
  }, [gastos])

  const gastosFiltrados = useMemo(
    () =>
      gastos
        .filter(
          (gasto) =>
            gasto.data.slice(0, 7) === chaveMesSelecionado &&
            (filtroOrigem === 'todos' || gasto.origem === filtroOrigem)
        )
        .sort(
          (a, b) => b.data.localeCompare(a.data) || b.id - a.id
        ),
    [gastos, chaveMesSelecionado, filtroOrigem]
  )

  const totalMes = somarGastos(gastosFiltrados)
  const totalCasa = somarGastos(
    gastosFiltrados.filter((gasto) => gasto.origem === 'casa')
  )
  const totalOficina = somarGastos(
    gastosFiltrados.filter((gasto) => gasto.origem === 'oficina')
  )

  const categorias = useMemo<CategoriaTotal[]>(() => {
    const agrupadas = new Map<string, number>()

    gastosFiltrados.forEach((gasto) => {
      const categoria = gasto.categoria?.trim() || 'Sem categoria'
      agrupadas.set(
        categoria,
        (agrupadas.get(categoria) ?? 0) + paraCentavos(gasto.valor)
      )
    })

    return [...agrupadas.entries()]
      .map(([categoria, centavos]) => ({ categoria, centavos }))
      .sort((a, b) => b.centavos - a.centavos)
      .map((categoria, indice) => ({
        ...categoria,
        cor: CORES_GRAFICO[indice % CORES_GRAFICO.length],
      }))
  }, [gastosFiltrados])

  const serieSeisMeses = useMemo<TotalMensal[]>(() => {
    const totaisPorMes = new Map<string, number>()

    gastos.forEach((gasto) => {
      if (filtroOrigem !== 'todos' && gasto.origem !== filtroOrigem) return
      const chave = gasto.data.slice(0, 7)
      totaisPorMes.set(
        chave,
        (totaisPorMes.get(chave) ?? 0) + paraCentavos(gasto.valor)
      )
    })

    return Array.from({ length: 6 }, (_, indice) => {
      const dataMes = new Date(anoSelecionado, mesSelecionado - 1 + indice - 5, 1)
      const ano = dataMes.getFullYear()
      const mes = dataMes.getMonth() + 1
      const chave = chaveDoMes(ano, mes)

      return {
        chave,
        rotulo: `${MESES[mes - 1].slice(0, 3)}/${String(ano).slice(-2)}`,
        centavos: totaisPorMes.get(chave) ?? 0,
      }
    })
  }, [gastos, anoSelecionado, mesSelecionado, filtroOrigem])

  const maiorBarra = Math.max(...serieSeisMeses.map((mes) => mes.centavos), 0)
  const totalSeisMeses = somarGastos(
    gastos.filter((gasto) => {
      const indiceMes = serieSeisMeses.findIndex(
        (mes) => mes.chave === gasto.data.slice(0, 7)
      )
      return (
        indiceMes >= 0 &&
        (filtroOrigem === 'todos' || gasto.origem === filtroOrigem)
      )
    })
  )

  const mensagemGastoSalvo = gastoSalvo
    ? gastoSalvo.data.slice(0, 7) === chaveMesSelecionado &&
      (filtroOrigem === 'todos' || gastoSalvo.origem === filtroOrigem)
      ? `Gasto ${gastoAtualizado ? 'atualizado' : 'salvo'} e incluído na seleção atual.`
      : `Gasto ${gastoAtualizado ? 'atualizado' : 'salvo'}, mas não aparece na seleção atual.`
    : ''

  const gradientePizza = useMemo(() => {
    if (totalMes === 0) return 'conic-gradient(#e5ebe7 0% 100%)'

    let inicio = 0
    const fatias = categorias.map((categoria) => {
      const fim = inicio + (categoria.centavos / totalMes) * 100
      const fatia = `${categoria.cor} ${inicio}% ${fim}%`
      inicio = fim
      return fatia
    })

    return `conic-gradient(${fatias.join(', ')})`
  }, [categorias, totalMes])

  function limparFormulario() {
    setNovoGasto({
      descricao: '',
      valor: '',
      data: '',
      categoria: '',
      origem: 'oficina',
    })
    setGastoEmEdicaoId(null)
  }

  function iniciarEdicao(gasto: Gasto) {
    setGastoEmEdicaoId(gasto.id)
    setNovoGasto({
      descricao: gasto.descricao,
      valor: String(gasto.valor),
      data: gasto.data,
      categoria: gasto.categoria,
      origem: gasto.origem,
    })
    setErroCadastro('')
    setGastoSalvo(null)
    setGastoAtualizado(false)
    formularioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function cancelarEdicao() {
    if (envioEmAndamento.current) return

    limparFormulario()
    setErroCadastro('')
    setGastoSalvo(null)
    setGastoAtualizado(false)
  }

  async function registrarGasto(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()

    if (envioEmAndamento.current) return

    envioEmAndamento.current = true
    setEnviando(true)
    setErroCadastro('')
    setGastoSalvo(null)
    const idEmEdicao = gastoEmEdicaoId
    const estaEditando = idEmEdicao !== null

    const dadosParaEnvio = {
      descricao: novoGasto.descricao.trim(),
      valor: Number(novoGasto.valor),
      data: novoGasto.data,
      categoria: novoGasto.categoria.trim(),
      origem: novoGasto.origem,
    }

    try {
      const resposta = await fetch(
        estaEditando ? `/api/gastos/${idEmEdicao}` : '/api/gastos',
        {
          method: estaEditando ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dadosParaEnvio),
        }
      )

      if (!resposta.ok) {
        if (estaEditando && resposta.status === 404) {
          throw new Error('Este gasto não foi encontrado. Atualize a lista e tente novamente.')
        }
        if (resposta.status === 422) {
          throw new Error('Confira os campos: a API recusou os dados enviados.')
        }
        throw new Error(
          estaEditando
            ? 'Não foi possível atualizar o gasto. Tente novamente.'
            : 'Não foi possível salvar o gasto. Tente novamente.'
        )
      }

      if (estaEditando) {
        const gastoAtualizadoDaApi: Gasto = await resposta.json()
        setGastos((atuais) =>
          atuais
            .map((gasto) =>
              gasto.id === gastoAtualizadoDaApi.id ? gastoAtualizadoDaApi : gasto
            )
            .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id)
        )
        limparFormulario()
        setGastoSalvo(gastoAtualizadoDaApi)
        setGastoAtualizado(true)
      } else {
        const resultado: { id: number } = await resposta.json()
        const gastoCriado: Gasto = {
          id: resultado.id,
          ...dadosParaEnvio,
        }

        setGastos((atuais) =>
          [...atuais, gastoCriado].sort(
            (a, b) => b.data.localeCompare(a.data) || b.id - a.id
          )
        )
        limparFormulario()
        setGastoSalvo(gastoCriado)
        setGastoAtualizado(false)
      }
    } catch (erroEnvio) {
      setErroCadastro(
        erroEnvio instanceof Error
          ? erroEnvio.message
          : estaEditando
            ? 'Não foi possível atualizar o gasto. Tente novamente.'
            : 'Não foi possível salvar o gasto. Tente novamente.'
      )
    } finally {
      envioEmAndamento.current = false
      setEnviando(false)
    }
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">CONTROLE FINANCEIRO</p>
          <h1>Visão geral de gastos</h1>
          <p className="header-copy">
            Acompanhe os gastos da casa e da oficina por período.
          </p>
        </div>
        <span className="header-mark" aria-hidden="true">R$</span>
      </header>

      <section className="panel filters-panel" aria-labelledby="filters-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PERÍODO E ORIGEM</p>
            <h2 id="filters-title">Filtros</h2>
          </div>
          <p className="selection-label">
            {MESES[mesSelecionado - 1]} de {anoSelecionado}
          </p>
        </div>
        <div className="filters-grid">
          <label>
            Mês
            <select
              value={mesSelecionado}
              disabled={enviando}
              onChange={(evento) => setMesSelecionado(Number(evento.target.value))}
            >
              {MESES.map((mes, indice) => (
                <option key={mes} value={indice + 1}>{mes}</option>
              ))}
            </select>
          </label>
          <label>
            Ano
            <select
              value={anoSelecionado}
              disabled={enviando}
              onChange={(evento) => setAnoSelecionado(Number(evento.target.value))}
            >
              {anosDisponiveis.map((ano) => (
                <option key={ano} value={ano}>{ano}</option>
              ))}
            </select>
          </label>
          <label>
            Origem
            <select
              value={filtroOrigem}
              disabled={enviando}
              onChange={(evento) =>
                setFiltroOrigem(evento.target.value as FiltroOrigem)
              }
            >
              <option value="todos">Todos</option>
              <option value="casa">Casa</option>
              <option value="oficina">Oficina</option>
            </select>
          </label>
        </div>
      </section>

      <section
        ref={formularioRef}
        className="panel form-panel"
        aria-labelledby="form-title"
      >
        <div className="section-heading">
          <div>
            <p className="eyebrow">
              {gastoEmEdicaoId === null ? 'NOVO LANÇAMENTO' : 'EDITANDO LANÇAMENTO'}
            </p>
            <h2 id="form-title">
              {gastoEmEdicaoId === null ? 'Registrar gasto' : 'Editar gasto'}
            </h2>
          </div>
        </div>
        <form onSubmit={(evento) => void registrarGasto(evento)}>
          <fieldset disabled={enviando}>
            <div className="form-grid">
              <label htmlFor="descricao">
                Descrição
                <input
                  id="descricao"
                  type="text"
                  minLength={3}
                  maxLength={200}
                  required
                  value={novoGasto.descricao}
                  onChange={(evento) =>
                    setNovoGasto((atual) => ({ ...atual, descricao: evento.target.value }))
                  }
                />
              </label>
              <label htmlFor="valor">
                Valor
                <div className="currency-input">
                  <span aria-hidden="true">R$</span>
                  <input
                    id="valor"
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    required
                    value={novoGasto.valor}
                    onChange={(evento) =>
                      setNovoGasto((atual) => ({ ...atual, valor: evento.target.value }))
                    }
                  />
                </div>
              </label>
              <label htmlFor="data">
                Data
                <input
                  id="data"
                  type="date"
                  required
                  value={novoGasto.data}
                  onChange={(evento) =>
                    setNovoGasto((atual) => ({ ...atual, data: evento.target.value }))
                  }
                />
              </label>
              <label htmlFor="categoria">
                Categoria
                <input
                  id="categoria"
                  type="text"
                  minLength={2}
                  maxLength={100}
                  required
                  value={novoGasto.categoria}
                  onChange={(evento) =>
                    setNovoGasto((atual) => ({ ...atual, categoria: evento.target.value }))
                  }
                />
              </label>
              <label htmlFor="origem">
                Origem
                <select
                  id="origem"
                  required
                  value={novoGasto.origem}
                  onChange={(evento) =>
                    setNovoGasto((atual) => ({
                      ...atual,
                      origem: evento.target.value as OrigemGasto,
                    }))
                  }
                >
                  <option value="oficina">Oficina</option>
                  <option value="casa">Casa</option>
                </select>
              </label>
            </div>
            <button className="save-button" type="submit" disabled={enviando || carregando}>
              {gastoEmEdicaoId === null
                ? enviando ? 'Salvando...' : 'Salvar gasto'
                : enviando ? 'Salvando alterações...' : 'Salvar alterações'}
            </button>
            {gastoEmEdicaoId !== null && (
              <button
                className="cancel-edit-button"
                type="button"
                disabled={enviando}
                onClick={cancelarEdicao}
              >
                Cancelar edição
              </button>
            )}
          </fieldset>
          {enviando && (
            <p className="form-status" role="status">
              {gastoEmEdicaoId === null ? 'Salvando gasto...' : 'Salvando alterações...'}
            </p>
          )}
          {mensagemGastoSalvo && <p className="form-status success" role="status">{mensagemGastoSalvo}</p>}
          {erroCadastro && <p className="form-status error" role="alert">{erroCadastro}</p>}
        </form>
      </section>

      {carregando && (
        <div className="notice" role="status">Carregando gastos...</div>
      )}
      {erro && <div className="notice error" role="alert">{erro}</div>}

      {!carregando && !erro && (
        <>
          <section className="summary-grid" aria-label="Resumo dos gastos">
            <article className="summary-card summary-primary">
              <span className="summary-icon" aria-hidden="true">↗</span>
              <p>Total no mês</p>
              <strong>{formatarMoeda(totalMes)}</strong>
              <small>{MESES[mesSelecionado - 1]} de {anoSelecionado}</small>
            </article>
            <article className="summary-card">
              <span className="summary-icon home-icon" aria-hidden="true">⌂</span>
              <p>Gastos da casa</p>
              <strong>{formatarMoeda(totalCasa)}</strong>
              <small>No período e origem selecionados</small>
            </article>
            <article className="summary-card">
              <span className="summary-icon workshop-icon" aria-hidden="true">⚒</span>
              <p>Gastos da oficina</p>
              <strong>{formatarMoeda(totalOficina)}</strong>
              <small>No período e origem selecionados</small>
            </article>
            <article className="summary-card">
              <span className="summary-icon count-icon" aria-hidden="true">#</span>
              <p>Gastos encontrados</p>
              <strong>{gastosFiltrados.length.toLocaleString('pt-BR')}</strong>
              <small>No mês e origem selecionados</small>
            </article>
          </section>

          <section className="charts-grid" aria-label="Gráficos de gastos">
            <article className="panel chart-panel">
              <div className="section-heading chart-heading">
                <div>
                  <p className="eyebrow">PARTICIPAÇÃO NO TOTAL</p>
                  <h2>Por categoria</h2>
                </div>
                <span className="chart-period">{MESES[mesSelecionado - 1]}</span>
              </div>
              {categorias.length === 0 ? (
                <div className="empty-chart">
                  <div className="empty-pie" aria-hidden="true" />
                  <p>Não há gastos nesta seleção para calcular as categorias.</p>
                </div>
              ) : (
                <div className="pie-layout">
                  <div
                    className="pie-chart"
                    style={{ background: gradientePizza }}
                    role="img"
                    aria-label={`Gastos por categoria, total de ${formatarMoeda(totalMes)}`}
                  >
                    <div className="pie-center">
                      <span>Total do período</span>
                      <strong>{formatarMoeda(totalMes)}</strong>
                      <small>100% dos gastos</small>
                    </div>
                  </div>
                  <ul className="category-legend">
                    {categorias.map((categoria) => {
                      const percentual = totalMes > 0
                        ? (categoria.centavos / totalMes) * 100
                        : 0
                      return (
                        <li key={categoria.categoria}>
                          <span className="legend-dot" style={{ background: categoria.cor }} />
                          <span className="legend-name">{categoria.categoria}</span>
                          <span className="legend-value">{formatarMoeda(categoria.centavos)}</span>
                          <strong>{percentual.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</strong>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
            </article>

            <article className="panel chart-panel">
              <div className="section-heading chart-heading">
                <div>
                  <p className="eyebrow">TENDÊNCIA</p>
                  <h2>Últimos seis meses</h2>
                </div>
                <span className="chart-period">
                  {filtroOrigem === 'todos' ? 'Todas as origens' : filtroOrigem === 'casa' ? 'Casa' : 'Oficina'}
                </span>
              </div>
              <div className="bar-chart" role="list" aria-label="Total de gastos nos seis meses selecionados">
                {serieSeisMeses.map((mes) => {
                  const largura = maiorBarra > 0
                    ? (mes.centavos / maiorBarra) * 100
                    : 0
                  return (
                    <div className="bar-row" key={mes.chave} role="listitem">
                      <span className="bar-month">{mes.rotulo}</span>
                      <div className="bar-track" aria-hidden="true">
                        <div className="bar-fill" style={{ width: `${largura}%` }} />
                      </div>
                      <strong className="bar-value">{formatarMoeda(mes.centavos)}</strong>
                    </div>
                  )
                })}
              </div>
              {totalSeisMeses === 0 && (
                <p className="chart-note">Sem gastos nesses seis meses. Os meses aparecem com valor zero.</p>
              )}
            </article>
          </section>

          <section className="panel list-panel" aria-labelledby="list-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">LANÇAMENTOS</p>
                <h2 id="list-title">Gastos do período</h2>
              </div>
              <span className="result-count">
                {gastosFiltrados.length.toLocaleString('pt-BR')} {gastosFiltrados.length === 1 ? 'gasto' : 'gastos'}
              </span>
            </div>
            {gastosFiltrados.length === 0 ? (
              <div className="empty-list">
                <span aria-hidden="true">◌</span>
                <p>Nenhum gasto encontrado com os filtros selecionados.</p>
              </div>
            ) : (
              <>
                <div className="expense-list-head" aria-hidden="true">
                  <span>Descrição</span>
                  <span>Valor</span>
                  <span>Data</span>
                  <span>Categoria</span>
                  <span>Origem</span>
                  <span>Ações</span>
                </div>
                <ul className="expense-list">
                  {gastosFiltrados.map((gasto) => (
                    <li key={gasto.id} className="expense-row">
                      <span className="expense-description" data-label="Descrição">
                        {gasto.descricao}
                      </span>
                      <strong className="expense-amount" data-label="Valor">
                        {formatarMoeda(paraCentavos(gasto.valor))}
                      </strong>
                      <time className="expense-date" dateTime={gasto.data} data-label="Data">
                        {formatarData(gasto.data)}
                      </time>
                      <span className="expense-category" data-label="Categoria">
                        {gasto.categoria}
                      </span>
                      <span className={`origin-badge origin-${gasto.origem}`} data-label="Origem">
                        {gasto.origem === 'casa' ? 'Casa' : 'Oficina'}
                      </span>
                      <div className="expense-actions">
                        <button
                          className="expense-edit-button"
                          type="button"
                          disabled={enviando}
                          aria-label={`Editar gasto: ${gasto.descricao}`}
                          onClick={() => iniciarEdicao(gasto)}
                        >
                          Editar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}

      <footer className="dashboard-footer">Controle Financeiro</footer>
    </main>
  )
}

export default App
