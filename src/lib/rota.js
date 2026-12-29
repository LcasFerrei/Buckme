// Cada página tem um endereço próprio, pra o F5 e o "voltar" do navegador manterem onde a pessoa está.
// route: { tab, seg?, cartao?, meta?, alvo? }  <->  /contas/cartoes/abc, /metas/xyz, /uber/meta-da-semana?mes=2027-01

const ABAS = ['inicio', 'extrato', 'contas', 'agenda', 'uber', 'metas', 'moto', 'ajustes']
// nome interno da aba <-> pedaço do endereço
const SEGS = {
  contas: { mes: '', futuras: 'futuras', cartao: 'cartoes', emp: 'emprestimos', receber: 'receber' },
  uber: { semanas: '', previsao: 'meta-da-semana' },
}

export function caminho(r) {
  if (!r || r.tab === 'inicio') return '/'
  let p = '/' + r.tab
  const seg = SEGS[r.tab]?.[r.seg]
  if (seg) p += '/' + seg
  if (r.tab === 'contas' && r.seg === 'cartao' && r.cartao) p += '/' + encodeURIComponent(r.cartao)
  if (r.tab === 'metas' && r.meta) p += '/' + encodeURIComponent(r.meta)
  if (((r.tab === 'uber' && r.seg === 'previsao') || r.tab === 'agenda') && r.alvo) p += '?mes=' + r.alvo
  return p
}

export function lerRota(loc = window.location) {
  const [tab = 'inicio', a, b] = loc.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  if (!ABAS.includes(tab)) return { tab: 'inicio' }
  const r = { tab }
  const segs = SEGS[tab]
  if (segs && a) {
    const seg = Object.keys(segs).find(k => segs[k] === a)
    if (seg) r.seg = seg
  }
  if (tab === 'contas' && r.seg === 'cartao' && b) r.cartao = b
  if (tab === 'metas' && a) r.meta = a
  if ((tab === 'uber' && r.seg === 'previsao') || tab === 'agenda') {
    const mes = new URLSearchParams(loc.search).get('mes')
    if (/^\d{4}-\d{2}$/.test(mes || '')) r.alvo = mes
  }
  return r
}
