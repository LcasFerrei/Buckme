import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import Icon from '../components/Icon'
import { useDialog } from '../components/Dialog'
import { Card } from '../components/ui'
import { estadoInicial, migrar } from '../lib/state'
import { br, dBR, formData, hoje, num } from '../lib/format'
import { eventosGoogle } from '../lib/agenda'
import { ativarPush, desativarPush, estadoPush, precisaInstalar, pushSuportado, salvarPrefsPush, testarPush } from '../lib/push'
import { telefoneBonito } from '../lib/conta'
import { atualizarGoogle, conectarGoogle, desvincularGoogle, sincronizarGoogle, useGoogle } from '../lib/google'

const STATUS = { ok: 'Tudo salvo na nuvem.', salvando: 'Salvando…', carregando: 'Carregando…', offline: 'Sem conexão com a nuvem. O que você mudar fica salvo neste aparelho e sobe depois.' }

export default function Ajustes({ go }) {
  const { S, update, replace, toast, sync, status } = useStore()
  const dlg = useDialog()
  const [pcts, setPcts] = useState(() => Object.fromEntries(S.caixinhas.map(c => [c.id, c.pct])))
  const arquivo = useRef()
  const total = Object.values(pcts).reduce((a, b) => a + (parseInt(b) || 0), 0)

  const salvar = e => {
    const d = formData(e)
    update(s => {
      s.config.salario = num(d.salario); s.config.diaSalario = parseInt(d.dia) || 5; s.config.salarioAntes = !!d.antes
      s.caixinhas.forEach(c => { c.pct = parseInt(pcts[c.id]) || 0 })
    })
    toast(total === 100 ? 'Salvo!' : `Salvo, mas as % somam ${total}%`)
  }
  const exportar = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }))
    a.download = `buckme-backup-${hoje()}.json`; a.click()
  }
  const importar = e => {
    const file = e.target.files[0]; if (!file) return
    const r = new FileReader()
    r.onload = async () => {
      e.target.value = ''
      let d
      try { d = JSON.parse(r.result); if (!d.entradas) throw 0 }
      catch { return dlg.avisar({ titulo: 'Arquivo inválido', texto: 'Esse arquivo não é um backup do Buckme.', icone: 'alert' }) }
      if (await dlg.confirmar({ titulo: 'Importar backup?', texto: 'Os dados atuais serão substituídos pelos do arquivo.', ok: 'Importar', icone: 'upload' })) {
        replace(migrar(d)); toast('Backup importado'); go('inicio')
      }
    }
    r.readAsText(file)
  }
  const sair = async () => { if (!await sync.sair()) toast('Ainda não salvou na nuvem. Tente de novo.') }
  const zerar = async () => {
    if (!await dlg.confirmar({ titulo: 'Apagar todos os dados?', texto: 'Contas, cartões, metas, Uber, tudo. Exporte um backup antes.', ok: 'Continuar', perigo: true, icone: 'trash' })) return
    if (!await dlg.confirmar({ titulo: 'Tem certeza mesmo?', texto: 'Não dá pra desfazer.', ok: 'Apagar tudo', perigo: true, icone: 'alert' })) return
    replace(estadoInicial()); go('inicio')
  }

  return <div className="split-view">
    <div className="col-main">
    <Card>
      <h2>Salário (CLT)</h2>
      <form className="f" onSubmit={salvar}>
        <label>Salário líquido<input name="salario" inputMode="decimal" defaultValue={br(S.config.salario)} /></label>
        <label>Dia do pagamento<input name="dia" type="number" min="1" max="31" defaultValue={S.config.diaSalario} /></label>
        <label className="inline full"><input type="checkbox" name="antes" defaultChecked={!!S.config.salarioAntes} />Paga as contas do mês seguinte (o de 30/12 é pra janeiro)</label>
        <div className="full">
          <h3 style={{ marginTop: 10 }}>Distribuição do lucro do Uber</h3>
          {S.caixinhas.map(c => (
            <label className="inline dist" key={c.id}>
              <span>{c.nome}{c.tipo === 'caixa' && <small className="mut"> (entra no caixa do mês)</small>}</span>
              <input type="number" min="0" max="100" value={pcts[c.id] ?? 0} onChange={e => setPcts({ ...pcts, [c.id]: e.target.value })} style={{ width: 80 }} /> %
            </label>
          ))}
          <div className={total === 100 ? 'pos' : 'warn'}>Total: {total}%</div>
        </div>
        <button className="b full">Salvar</button>
      </form>
    </Card>
    <div className="aj-duo">
      <AvisosCard />
      <GoogleCard />
    </div>
    </div>
    <div className="col-side">
    <ContaCard sair={sair} status={status} />
    <Card>
      <h2>Backup</h2>
      <p className="mut" style={{ marginTop: 0, fontSize: 13 }}>Exporte de vez em quando pra ter uma cópia sua, fora da nuvem.</p>
      <div className="btns">
        <button className="s" onClick={exportar}><Icon n="download" s={15} /> Exportar</button>
        <button className="s" onClick={() => arquivo.current.click()}><Icon n="upload" s={15} /> Importar</button>
        <button className="s danger" onClick={zerar}><Icon n="trash" s={15} /> Apagar tudo</button>
      </div>
      <input type="file" ref={arquivo} accept="application/json" hidden onChange={importar} />
    </Card>
    </div>
  </div>
}

const VOLTA_GOOGLE = {
  cancelado: ['Vínculo cancelado', 'Você fechou a tela do Google antes de permitir. Dá pra tentar de novo quando quiser.'],
  invalido: ['O pedido expirou', 'Demorou mais de 10 minutos ou o link não era deste site. Clique em vincular de novo.'],
  'sem-permissao': ['Faltou a permissão da agenda', 'Na tela do Google, deixe marcada a opção de criar e editar agendas do app.'],
  erro: ['O Google não completou o vínculo', 'Tente de novo em instantes. Se continuar, confira o ID do cliente e o endereço de retorno no Google Cloud.'],
}
const quando = iso => iso ? `${dBR(iso.slice(0, 10))} às ${new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'ainda não'

const LogoG = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
)

/** Vincular a conta do Google: a agenda e as contas em aberto vão pra uma agenda "Buckme" no Google Agenda. */
function GoogleCard() {
  const { S, toast } = useStore()
  const dlg = useDialog()
  const g = useGoogle()
  const [enviando, setEnviando] = useState(false)

  const enviar = async () => {
    setEnviando(true)
    const r = await sincronizarGoogle(eventosGoogle(S, hoje()))
    setEnviando(false)
    if (r.erro) dlg.avisar({ titulo: 'Não deu pra enviar tudo', texto: r.erro, icone: 'alert' })
    else toast(r.enviados || r.apagados ? `Google Agenda atualizado (${r.enviados} enviado(s), ${r.apagados} removido(s))` : 'Google Agenda já estava em dia')
  }
  // volta da tela do Google: /ajustes?google=ok|cancelado|...
  useEffect(() => {
    const v = new URLSearchParams(location.search).get('google')
    if (!v) return
    history.replaceState(null, '', '/ajustes')
    if (v === 'ok') atualizarGoogle().then(e => { if (e?.vinculado) { toast('Conta do Google vinculada'); enviar() } })
    else if (VOLTA_GOOGLE[v]) dlg.avisar({ titulo: VOLTA_GOOGLE[v][0], texto: VOLTA_GOOGLE[v][1], icone: 'alert' })
  }, [])

  const desvincular = async () => {
    if (!await dlg.confirmar({ titulo: 'Desvincular o Google?', texto: 'A agenda "Buckme" é apagada do seu Google Agenda e o Buckme perde o acesso. Suas outras agendas não são tocadas, e nada some do Buckme.', ok: 'Desvincular', perigo: true, icone: 'alert' })) return
    toast(await desvincularGoogle() ? 'Google desvinculado' : 'Não deu pra desvincular agora')
  }

  return <Card className="google-card">
    <h2>Google Agenda</h2>
    {g?.vinculado ? <>
      <div className="gg-conta"><LogoG /><div className="grow"><b>{g.email || 'Conta vinculada'}</b><small>Vinculada desde {dBR(g.desde.slice(0, 10))}</small></div><span className="tag">Ativo</span></div>
      <p className="mut gg-txt">Seus eventos e as contas em aberto dos próximos 12 meses vão pra agenda <b>Buckme</b> no Google, com aviso na véspera. Mudou algo aqui, atualiza lá sozinho. Última atualização: {quando(g.ultimo)}.</p>
      <div className="btns">
        <button className="s" onClick={enviar} disabled={enviando}><Icon n="upload" s={15} /> {enviando ? 'Enviando…' : 'Sincronizar agora'}</button>
        <button className="s danger" onClick={desvincular}>Desvincular</button>
      </div>
    </> : <>
      <p className="mut gg-txt">Vincule sua conta pra ver no Google Agenda (e no celular) seus eventos e as contas a pagar. O Buckme cria uma agenda própria, <b>Buckme</b>, e só mexe nela.</p>
      <button className="gg-btn" onClick={conectarGoogle} disabled={!g?.configurado}><LogoG /> Vincular conta do Google</button>
      {g && !g.configurado && <small className="mut gg-aviso">Falta ligar o acesso ao Google no servidor (ID do cliente e chave secreta do Google Cloud). Depois disso o botão funciona.</small>}
      {!g && <small className="mut gg-aviso">Disponível no site publicado (precisa do servidor do Buckme).</small>}
    </>}
  </Card>
}

/** Avisos no celular: contas vencendo/atrasadas e eventos, mesmo com o app fechado. Vale por aparelho. */
function AvisosCard() {
  const { toast } = useStore()
  const dlg = useDialog()
  const [e, setE] = useState(null) // estado do servidor e deste aparelho
  const [prefs, setPrefs] = useState({ contas: true, eventos: true, hora: 8 })
  const [ocupado, setOcupado] = useState(false)
  const carregar = () => estadoPush().then(x => { setE(x); if (x.prefs) setPrefs(p => ({ ...p, ...x.prefs })) })
  useEffect(() => { carregar() }, [])

  const ativar = async () => {
    setOcupado(true)
    const r = await ativarPush(e.chave, prefs).catch(() => ({ erro: 'servidor' }))
    setOcupado(false)
    if (r.erro === 'permissao') return dlg.avisar({ titulo: 'Avisos bloqueados', icone: 'alert', texto: 'O navegador não deixou mostrar avisos. Libere nas configurações do site (cadeado ao lado do endereço › Notificações › Permitir) e tente de novo.' })
    if (r.erro) return dlg.avisar({ titulo: 'Não deu pra ativar', texto: 'O servidor não respondeu. Tente de novo em instantes.', icone: 'alert' })
    toast('Avisos ligados neste aparelho'); carregar()
  }
  const mudar = async (k, v) => {
    const p = { ...prefs, [k]: v }
    setPrefs(p)
    if (e?.inscrito && !await salvarPrefsPush(p)) toast('Não salvou. Tente de novo.')
  }
  const testar = async () => { const erro = await testarPush(); erro ? dlg.avisar({ titulo: 'O teste não chegou', texto: erro, icone: 'alert' }) : toast('Aviso de teste enviado') }
  const desativar = async () => { await desativarPush(); toast('Avisos desligados neste aparelho'); carregar() }

  const HORAS = Array.from({ length: 18 }, (_, i) => i + 5)
  return <Card className="avisos-card">
    <h2>Avisos no celular</h2>
    {!e ? <p className="mut gg-txt">Verificando…</p>
      : !pushSuportado() ? <p className="mut gg-txt">Este navegador não recebe avisos. No celular, use o Chrome (Android) ou o Safari com o Buckme na Tela de Início (iPhone).</p>
      : precisaInstalar() ? <p className="mut gg-txt">No iPhone, os avisos só funcionam com o Buckme instalado: toque em <b>Compartilhar</b> › <b>Adicionar à Tela de Início</b>, abra pelo ícone e volte aqui.</p>
      : e.servidor === null ? <p className="mut gg-txt">Disponível no site publicado (precisa do servidor do Buckme).</p>
      : !e.servidor ? <p className="mut gg-txt">Falta ligar os avisos no servidor (chaves de push). Depois disso o botão aparece aqui.</p>
      : <>
        <p className="mut gg-txt">{e.inscrito ? 'Ligados neste aparelho. Chegam mesmo com o Buckme fechado.' : 'Receba no celular as contas que vencem, as atrasadas e os seus eventos, mesmo com o Buckme fechado.'}</p>
        <div className="av-ops">
          <label className="inline"><input type="checkbox" checked={prefs.contas} onChange={x => mudar('contas', x.target.checked)} />Contas vencendo hoje e amanhã, e atrasadas</label>
          <label className="inline"><input type="checkbox" checked={prefs.eventos} onChange={x => mudar('eventos', x.target.checked)} />Eventos do dia, e 1 hora antes de cada um</label>
          <label className="inline av-hora">Resumo do dia às
            <select value={prefs.hora} onChange={x => mudar('hora', +x.target.value)}>{HORAS.map(h => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}</select>
          </label>
        </div>
        {e.inscrito ? <div className="btns">
          <button className="s" onClick={testar}><Icon n="bell" s={15} /> Mandar teste</button>
          <button className="s danger" onClick={desativar}>Desligar neste aparelho</button>
        </div> : <button className="b full-w" onClick={ativar} disabled={ocupado}><Icon n="bell" s={16} /> {ocupado ? 'Ativando…' : 'Ativar avisos neste aparelho'}</button>}
        {e.permissao === 'denied' && !e.inscrito && <small className="mut gg-aviso">Os avisos estão bloqueados neste navegador. Libere em Configurações do site › Notificações.</small>}
      </>}
  </Card>
}

/** Quem está logado, a nuvem e, se ainda existirem, os dados de antes das contas pra trazer. */
function ContaCard({ sair, status }) {
  const { sync, toast } = useStore()
  const dlg = useDialog()
  const [eu, setEu] = useState(null)
  useEffect(() => {
    let vivo = true
    fetch('/api/eu').then(r => r.ok ? r.json() : null).then(d => { if (vivo && d) setEu(d) }).catch(() => {})
    return () => { vivo = false }
  }, [])

  const trazer = async () => {
    const r = await dlg.form({
      titulo: 'Trazer os dados antigos',
      texto: 'Digite a senha que você usava antes das contas. Os dados de agora nesta conta serão trocados pelos antigos.',
      campos: [{ name: 'senha', label: 'Senha antiga', tipo: 'password' }], ok: 'Trazer',
    })
    if (!r) return
    const falha = await sync.trazerDadosAntigos(r.senha)
    if (falha) return dlg.avisar({ titulo: 'Não deu certo', texto: falha, icone: 'alert' })
    setEu({ ...eu, dadosAntigos: false })
    toast('Dados antigos trazidos!')
  }

  const u = eu?.usuario
  return <Card>
    <h2>Sua conta</h2>
    {u && <div className="conta-topo">
      <span className="conta-av">{(u.nome || '?').trim()[0].toUpperCase()}</span>
      <div style={{ minWidth: 0 }}>
        <b>{u.nome}</b>
        <small>{u.email}</small>
        {u.telefone && <small>WhatsApp {telefoneBonito(u.telefone)}</small>}
      </div>
    </div>}
    <p className="mut" style={{ margin: '0 0 12px', fontSize: 13 }}>{STATUS[status]}</p>
    <div className="btns"><button className="s" onClick={sair}>Sair desta conta</button></div>
    {eu?.dadosAntigos && <div className="conta-antigos">
      <p>Você já usava o Buckme com a senha única? Traga aqueles dados pra esta conta.</p>
      <button className="s" onClick={trazer}><Icon n="download" s={15} /> Trazer dados antigos</button>
    </div>}
  </Card>
}
