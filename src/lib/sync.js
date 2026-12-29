import { estadoInicial, KEY, migrar } from './state'

const KEY_SYNC = 'buckme_sync'

const api = (metodo, rota, corpo) => fetch('/api/' + rota, {
  method: metodo,
  headers: corpo ? { 'Content-Type': 'application/json' } : undefined,
  body: corpo && JSON.stringify(corpo),
})

/** O estado foi mexido? (os ids dos itens da moto são sorteados, então ficam fora da comparação) */
const semIds = S => JSON.stringify({ ...S, moto: { ...S.moto, itens: S.moto.itens.map(i => ({ ...i, id: 0 })) } })
const temDados = S => semIds(S) !== semIds(estadoInicial())

/**
 * Mantém o estado local e o da nuvem iguais. O app sempre lê e grava local primeiro; a nuvem vem atrás.
 *   ler()          -> estado atual da tela
 *   aplicar(S)     -> troca o estado da tela (sem marcar como alterado)
 *   avisar(status) -> 'carregando' | 'login' | 'ok' | 'salvando' | 'offline' | 'conflito'
 */
export function criarSync({ ler, aplicar, avisar }) {
  let meta = null // { versao, sujo }: última versão da nuvem que este aparelho conhece, e se há algo por enviar
  try { meta = JSON.parse(localStorage.getItem(KEY_SYNC)) } catch { /* começa do zero */ }
  let status = 'carregando', ocupado = false, timer, remoto = null, uid = meta?.uid ?? null
  let enviados = [] // envios sem confirmação: a resposta pode ter se perdido depois de a nuvem salvar

  const setStatus = s => { status = s; avisar(s) }
  // `uid`: de qual conta são os dados deste aparelho (sem ele, são de antes das contas)
  const setMeta = m => { meta = { ...m, uid }; localStorage.setItem(KEY_SYNC, JSON.stringify(meta)) }
  const agendar = ms => { clearTimeout(timer); timer = setTimeout(sincronizar, ms) }

  const usarNuvem = r => { aplicar(migrar(r.dados)); setMeta({ versao: r.versao, sujo: false }) }

  /** Compara com o que veio da nuvem. Devolve false se precisa perguntar pra pessoa. */
  function conciliar(r) {
    if (r.uid && r.uid !== uid) {
      // os dados guardados aqui são de outra conta: não mistura, fica com os da conta que entrou
      if (meta?.uid) { aplicar(estadoInicial()); meta = null; enviados = [] }
      uid = r.uid
    }
    if (!r.dados) { setMeta({ versao: r.versao, sujo: true }); return true } // nuvem vazia: sobe o que tem aqui
    if (meta ? !meta.sujo : !temDados(ler())) {
      if (meta?.versao !== r.versao) usarNuvem(r)
      return true
    }
    if (meta?.versao === r.versao) return true
    const daNuvem = JSON.stringify(r.dados), daqui = JSON.stringify(ler())
    if (daNuvem === daqui || enviados.includes(daNuvem)) { // já é igual, ou é um envio nosso que chegou
      setMeta({ versao: r.versao, sujo: daNuvem !== daqui })
      return true
    }
    remoto = r
    setStatus('conflito')
    return false
  }

  async function sincronizar() {
    if (ocupado || status === 'conflito' || status === 'login') return
    ocupado = true
    clearTimeout(timer)
    try {
      if (!meta?.sujo) {
        const r = await api('GET', 'dados')
        if (r.status === 401) return setStatus('login')
        if (!r.ok) throw new Error('GET ' + r.status)
        if (!conciliar(await r.json())) return
      }
      while (meta.sujo) {
        setStatus('salvando')
        const S = ler()
        const texto = JSON.stringify(S)
        if (enviados.at(-1) !== texto) enviados = [...enviados, texto].slice(-20)
        const r = await api('PUT', 'dados', { base: meta.versao, dados: S })
        if (r.status === 401) return setStatus('login')
        if (r.status === 409) { if (!conciliar(await r.json())) return; continue }
        if (!r.ok) throw new Error('PUT ' + r.status)
        const { versao } = await r.json()
        enviados = []
        setMeta({ versao, sujo: ler() !== S }) // mudou enquanto enviava? manda de novo
      }
      setStatus('ok')
    } catch (e) {
      console.warn('Sem sincronizar:', e)
      setStatus('offline')
      agendar(20000)
    } finally {
      ocupado = false
    }
  }

  async function abrir(rota, corpo) {
    try {
      const r = await api('POST', rota, corpo)
      if (!r.ok) {
        const d = await r.json().catch(() => ({}))
        return { erro: d.erro || 'Não deu certo. Tente de novo.', campo: d.campo }
      }
    } catch { return { erro: 'Sem conexão com o servidor.' } }
    setStatus('carregando')
    sincronizar()
    return null
  }

  const aoVoltar = () => { if (document.visibilityState === 'visible' || meta?.sujo) sincronizar() }

  return {
    iniciar() {
      document.addEventListener('visibilitychange', aoVoltar)
      window.addEventListener('focus', aoVoltar)
      window.addEventListener('online', aoVoltar)
      sincronizar()
      return () => {
        clearTimeout(timer)
        document.removeEventListener('visibilitychange', aoVoltar)
        window.removeEventListener('focus', aoVoltar)
        window.removeEventListener('online', aoVoltar)
      }
    },

    /** Chamar depois de cada alteração feita pela pessoa. */
    mudou() {
      if (meta) setMeta({ ...meta, sujo: true }) // sem meta, a primeira conversa com a nuvem é que decide
      agendar(800)
    },

    /** Entra numa conta que já existe. Devolve null se deu certo, ou { erro, campo }. */
    entrar: (login, senha) => abrir('entrar', { login, senha }),

    /** Cria a conta ({ nome, email, telefone, senha }) e já entra. Devolve null ou { erro, campo }. */
    cadastrar: campos => abrir('cadastro', campos),

    /** Traz pra esta conta os dados de antes das contas (os da senha única). Devolve null ou a mensagem de erro. */
    async trazerDadosAntigos(senha) {
      try {
        const r = await api('POST', 'conta/dados-antigos', { senha })
        if (!r.ok) return (await r.json().catch(() => ({}))).erro || 'Não deu certo. Tente de novo.'
      } catch { return 'Sem conexão com o servidor.' }
      clearTimeout(timer)
      setMeta({ versao: -1, sujo: false }) // força baixar da nuvem, por cima do que está aqui
      setStatus('carregando')
      await sincronizar()
      return null
    },

    /** Só sai se tudo já estiver na nuvem, porque apaga a cópia deste aparelho. */
    async sair() {
      await sincronizar()
      if (status !== 'ok' || meta?.sujo) return false
      try { if (!(await api('POST', 'sair')).ok) return false } catch { return false }
      localStorage.removeItem(KEY); localStorage.removeItem(KEY_SYNC)
      location.reload()
      return true
    },

    resolver(qual) {
      if (qual === 'nuvem') usarNuvem(remoto)
      else setMeta({ versao: remoto.versao, sujo: true })
      remoto = null
      setStatus('carregando')
      sincronizar()
    },

    get atualizadoNaNuvem() { return remoto?.atualizado },
  }
}
