import { useState } from 'react'
import { useStore } from '../store'
import { useDialog } from '../components/Dialog'
import Icon from '../components/Icon'
import { totalHoje } from '../lib/calc'
import { conferirCarteira, movimentosCarteira, saldoCarteira, usaCarteira } from '../lib/carteira'
import { br, dBR, hoje, num, R, uid } from '../lib/format'

const ACOES = [
  ['gastei', 'down', 'Gastei', 'saiu do bolso'],
  ['recebi', 'up', 'Recebi', 'entrou no bolso'],
  ['saque', 'download', 'Saquei', 'do banco pro bolso'],
  ['deposito', 'upload', 'Depositei', 'do bolso pro banco'],
  ['conferir', 'check', 'Contei as notas', 'acertar o saldo'],
]

/** Dinheiro em espécie: quanto está no bolso, quanto no banco, e o que mexeu nele. */
export default function CarteiraForm({ open, close }) {
  const { S, update, toast } = useStore()
  const dlg = useDialog()
  const cart = saldoCarteira(S), livre = totalHoje(S).livre, banco = Math.round((livre - cart) * 100) / 100
  const movs = movimentosCarteira(S)

  if (!usaCarteira(S)) return <Comecar close={close} />

  const mover = async tipo => {
    const saque = tipo === 'saque'
    const r = await dlg.form({
      titulo: saque ? 'Saquei dinheiro' : 'Depositei no banco',
      texto: saque ? 'Sai do banco e vai pra carteira. O total que você tem não muda.' : 'Sai da carteira e vai pro banco. O total que você tem não muda.',
      campos: [{ name: 'valor', label: 'Valor', tipo: 'money', meia: true }, { name: 'data', label: 'Data', valor: hoje(), tipo: 'date', meia: true }],
      ok: saque ? 'Saquei' : 'Depositei',
    })
    if (!r) return
    const v = num(r.valor), data = r.data || hoje()
    if (!(v > 0)) return toast('Informe o valor')
    if (!saque && v > saldoCarteira(S, data) + .004 && !await dlg.confirmar({ titulo: 'Mais do que tem na carteira', texto: `A carteira tinha ${R(saldoCarteira(S, data))} nesse dia. Depositar ${R(v)} mesmo assim?`, ok: 'Depositar', icone: 'alert' })) return
    update(s => { s.carteira.push({ id: uid(), tipo, valor: v, data }) })
    toast(saque ? 'Saque anotado' : 'Depósito anotado')
  }

  const conferir = async () => {
    const r = await dlg.form({
      titulo: 'Quanto tem na carteira?',
      texto: `Conte as notas e moedas. Pelo Buckme deveria ter ${R(cart)}. Se for diferente, a diferença é lançada pra o total ficar certo.`,
      campos: [{ name: 'valor', label: 'Tenho agora', valor: br(cart.toFixed(2)), tipo: 'money' }], ok: 'Acertar',
    })
    if (!r) return
    const v = num(r.valor)
    if (!(v >= 0)) return toast('Informe o valor')
    let dif = 0
    update(s => { dif = conferirCarteira(s, v) })
    toast(Math.abs(dif) < .005 ? 'Tudo certo, bateu!' : dif < 0 ? `Faltavam ${R(-dif)}: lançado como gasto sem anotar` : `Sobravam ${R(dif)}: lançado como entrada`)
  }

  const acao = k => k === 'gastei' ? open('gasto', { forma: 'especie' }) : k === 'recebi' ? open('entrada', { forma: 'especie' })
    : k === 'conferir' ? conferir() : mover(k)

  const apagar = async m => {
    if (await dlg.confirmar({ titulo: `Excluir "${m.desc}"?`, texto: 'O saldo da carteira é recalculado.', ok: 'Excluir', perigo: true, icone: 'trash' }))
      update(s => { s.carteira = s.carteira.filter(x => x.id !== m.id) })
  }

  return <div className="cart">
    <div className="cart-saldos">
      <div className="cart-bolso"><span className="dot in"><Icon n="wallet" s={16} /></span><small>Na carteira</small><b className={cart < 0 ? 'neg' : ''}>{R(cart)}</b></div>
      <div><small>No banco / Pix</small><b>{R(banco)}</b></div>
      <div><small>Livre pras contas</small><b>{R(livre)}</b></div>
    </div>
    {cart < 0 && <p className="cart-aviso"><Icon n="alert" s={15} /> A carteira ficou negativa: algum dinheiro entrou sem ser anotado. Use "Contei as notas" pra acertar.</p>}

    <div className="cart-acoes">
      {ACOES.map(([k, i, l, d]) => <button key={k} type="button" onClick={() => acao(k)}><span className="qi"><Icon n={i} s={18} /></span><b>{l}</b><small>{d}</small></button>)}
    </div>

    <h3 className="cart-tit">Últimos movimentos</h3>
    <div className="cart-lista">
      {movs.length ? movs.slice(0, 6).map(m => <div className="row" key={m.col + m.id}>
        <div className="grow"><div>{m.desc}</div><small>{dBR(m.data)}{m.cat ? ` · ${m.cat}` : ''}{m.col !== 'carteira' ? ' · no extrato' : ''}</small></div>
        <b className={m.valor < 0 ? 'neg' : 'pos'}>{m.valor < 0 ? '−' : '+'} {R(Math.abs(m.valor))}</b>
        {m.col === 'carteira' && !m.uber ? <button className="x" type="button" onClick={() => apagar(m)} aria-label="Excluir" title="Excluir"><Icon n="x" s={15} /></button> : <span className="cart-esp" />}
      </div>) : <p className="mut">Nada ainda.</p>}
      {movs.length > 6 && <small className="mut">Os outros estão no Extrato, no filtro "Espécie".</small>}
    </div>
  </div>
}

/** Primeira vez: quanto tem em dinheiro vivo agora. */
function Comecar({ close }) {
  const { update, toast } = useStore()
  const [novo, setNovo] = useState(false)
  const salvar = e => {
    e.preventDefault()
    const v = num(new FormData(e.currentTarget).get('valor'))
    if (!(v >= 0)) return toast('Informe o valor')
    update(s => {
      // já estava no total do Buckme: só passa a aparecer separado. Se não estava, entra como entrada em espécie.
      if (novo) s.entradas.push({ id: uid(), tipo: 'outro', desc: 'Dinheiro em espécie que eu tinha', valor: v, data: hoje(), forma: 'especie' })
      else s.carteira.push({ id: uid(), tipo: 'inicio', valor: v, data: hoje() })
    })
    toast('Carteira criada'); close()
  }
  return <form className="f cart-comecar" onSubmit={salvar}>
    <div className="full cart-intro">
      <span className="qi"><Icon n="wallet" s={22} /></span>
      <p>A carteira mostra quanto do seu dinheiro está <b>no bolso</b> e quanto está <b>no banco</b>. Gastos e entradas em espécie, saques e depósitos mexem nela.</p>
    </div>
    <label className="full">Quanto você tem em dinheiro vivo agora?<input name="valor" inputMode="decimal" placeholder="0,00" className="money" autoFocus /></label>
    <label className="inline full"><input type="checkbox" checked={novo} onChange={e => setNovo(e.target.checked)} />Esse dinheiro ainda não estava no Buckme (entra como entrada)</label>
    <small className="full mut">{novo ? 'Vai somar no total que você tem.' : 'Ele já faz parte do total que o Buckme mostra; só vai aparecer separado.'}</small>
    <div className="sheet-foot full"><button className="b full">Começar a carteira</button></div>
  </form>
}
