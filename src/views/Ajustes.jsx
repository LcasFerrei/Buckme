import { useRef, useState } from 'react'
import { useStore } from '../store'
import Icon from '../components/Icon'
import { useDialog } from '../components/Dialog'
import { Card } from '../components/ui'
import { estadoInicial, migrar } from '../lib/state'
import { br, formData, hoje, num } from '../lib/format'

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

    </div>
    <div className="col-side">
    <Card>
      <h2>Nuvem</h2>
      <p className="mut" style={{ marginTop: 0, fontSize: 13 }}>{STATUS[status]}</p>
      <div className="btns"><button className="s" onClick={sair}>Sair deste aparelho</button></div>
    </Card>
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
