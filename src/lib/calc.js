import { addDias, addM, dBR, diffM, diaMes, hoje, mesAtual, num, soma, uid } from './format'
import { CORES } from './constants'
import { corDoBanco } from './bancos'

/* ---------- cartão de crédito ---------- */
/** Compra antes do fechamento entra na fatura que fecha no mês; a partir do fechamento, na seguinte. */
export function mesFatura(c, data) {
  const fecha = +data.slice(8) >= c.fech ? addM(data.slice(0, 7), 1) : data.slice(0, 7)
  return c.venc > c.fech ? fecha : addM(fecha, 1)
}
/** Primeira fatura da compra. `fat` fixa o mês (saldo e parcelas que vieram de outra fatura). */
export const fatura1 = (c, x) => x.fat || mesFatura(c, x.data)
export function itensFatura(S, cid, m) {
  const c = S.cartoes.find(x => x.id === cid), out = []
  S.compras.filter(x => x.cartao === cid).forEach(x => {
    const n = diffM(fatura1(c, x), m)
    if (n >= 0 && n < x.parcelas) out.push({ ...x, n: n + 1, parcela: x.valor / x.parcelas })
  })
  return out
}
export const fatura = (S, cid, m) => itensFatura(S, cid, m).reduce((t, x) => t + x.parcela, 0)
/** Primeira fatura que interessa: pula as pagas e as que já fecharam sem nenhuma compra. */
export function faturaAtual(c, S) {
  let m = mesAtual()
  for (let i = 0; i < 24 && (c.pagos[m] != null || (hoje() >= fechamentoDe(c, m) && !(fatura(S, c.id, m) > 0))); i++) m = addM(m, 1)
  return m
}
export const valorFatura = (S, c, m) => c.pagos[m] != null ? c.pagos[m] : fatura(S, c.id, m)
export const fechamentoDe = (c, m) => diaMes(c.venc > c.fech ? m : addM(m, -1), c.fech)
export const statusFatura = (c, m) => c.pagos[m] != null ? 'Paga' : hoje() >= fechamentoDe(c, m) ? 'Fechada' : 'Aberta'
export function limiteUsado(S, c) {
  const ab = faturaAtual(c, S); let t = 0
  S.compras.filter(x => x.cartao === c.id).forEach(x => {
    const m0 = fatura1(c, x)
    for (let i = 0; i < x.parcelas; i++) { const m = addM(m0, i); if (m >= ab && c.pagos[m] == null) t += x.valor / x.parcelas }
  })
  return t
}
/* pagamento da fatura: pagos[m] = quanto saiu do caixa. Se foi menos que o total, o que faltou vira
 * compra nas próximas faturas, com deFatura = m (pra sair junto se o pagamento for desfeito). */
const cent = v => Math.round(v * 100) / 100
/** Conta do que faltou: { resto, rotativo (vai pra próxima, já com juros), custo (total de juros) }. */
export function restoFatura(total, { modo, pago, parcelas, parcela, fora, juros }) {
  if (modo === 'tudo') return { resto: 0, rotativo: 0, custo: 0 }
  const resto = cent(total - pago), base = modo === 'parte' ? resto : fora || 0, rotativo = cent(base * (1 + (juros || 0) / 100))
  return { resto, rotativo, custo: cent(rotativo + (modo === 'parcelado' ? parcelas * parcela : 0) - resto) }
}
export const restosDaFatura = (S, cid, m) => S.compras.filter(x => x.cartao === cid && x.deFatura === m)
/** Muta o rascunho. */
export function pagarFatura(d, cid, m, p) {
  const c = d.cartoes.find(x => x.id === cid), total = cent(fatura(d, cid, m)), r = restoFatura(total, p), mes = m.slice(5) + '/' + m.slice(0, 4)
  const add = (desc, valor, parcelas) => d.compras.push({ id: uid(), cartao: cid, desc, valor, cat: 'Outros', parcelas, data: hoje(), fat: addM(m, 1), deFatura: m })
  c.pagos[m] = p.modo === 'tudo' ? total : p.pago
  if (p.modo !== 'tudo' && p.juros > 0) c.juros = p.juros
  if (r.rotativo > 0) add(`Saldo da fatura ${mes}${p.juros > 0 ? ' + juros' : ''}`, r.rotativo, 1)
  if (p.modo === 'parcelado') add(`Parcelamento da fatura ${mes}`, cent(p.parcelas * p.parcela), p.parcelas)
}
/** Fatura de cada cartão mês a mês, de 5 meses atrás a 6 à frente, sem as pontas vazias: { meses: [{ m, valores, total }], max }. */
export function usoCartoes(S) {
  const meses = Array.from({ length: 12 }, (_, i) => {
    const m = addM(mesAtual(), i - 5), valores = S.cartoes.map(c => valorFatura(S, c, m))
    return { m, valores, total: valores.reduce((t, v) => t + v, 0) }
  })
  while (meses.length && !meses[0].total) meses.shift()
  while (meses.length && !meses[meses.length - 1].total) meses.pop()
  return { meses, max: Math.max(...meses.map(x => x.total), 1) }
}
/** Gastos do dia a dia + compras no cartão feitas no mês, do maior pro menor. O resto de fatura não conta: a compra original já contou. */
export function gastosPorCategoria(S, m) {
  const cats = {}
  ;[...S.gastos, ...S.compras.filter(x => !x.deFatura)].filter(x => x.data.slice(0, 7) === m).forEach(x => {
    const c = cats[x.cat || 'Outros'] ||= { cat: x.cat || 'Outros', valor: 0, itens: [] }
    c.valor += x.valor; c.itens.push(x)
  })
  const l = Object.values(cats).sort((a, b) => b.valor - a.valor)
  l.forEach(c => c.itens.sort((a, b) => b.valor - a.valor))
  return l
}
/** Contas do mês juntas pelo nome (as semanas do ônibus viram uma só), da maior pra menor. */
export function contasPorNome(cs) {
  const g = {}
  cs.filter(c => c.valor > 0).forEach(c => {
    const nome = nomeSerie(c).trim(), x = g[nome] ||= { cat: nome, valor: 0, itens: [] }
    x.valor += c.valor; x.itens.push(c)
  })
  return Object.values(g).sort((a, b) => b.valor - a.valor)
}
const TEX = { preto: 'metal', grafite: 'metal', ultra: 'metal', chumbo: 'metal', marinho: 'metal', croma: 'brilho', dourado: 'brilho', prata: 'brilho',
  champanhe: 'brilho', rosegold: 'brilho', bronze: 'brilho', branco: 'brilho' }
/** "#rrggbb" -> mesma cor mais escura (fim do degradê) e se o texto deve ser escuro. */
function corLivre(hex) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255
  const esc = v => Math.round(v * .45).toString(16).padStart(2, '0')
  const luz = (.299 * r + .587 * g + .114 * b) / 255
  return { de: hex, ate: '#' + esc(r) + esc(g) + esc(b), dk: luz > .62 }
}
/** Cor do cartão: { bg, dk (texto escuro), tex (textura), tx (cor do texto) }. Aceita cor genérica ou "banco:variante". */
export const corCartao = c => {
  const v = corDoBanco(c.cor)
  if (v) return { bg: `linear-gradient(135deg,${v.de} 0%,${v.ate} 100%)`, dk: !!v.dk, tex: v.tex || '', tx: v.tx || '' }
  if (/^#[0-9a-f]{6}$/i.test(c.cor || '')) { const l = corLivre(c.cor); return { bg: `linear-gradient(135deg,${l.de} 0%,${l.ate} 100%)`, dk: l.dk, tex: '', tx: '' } }
  const k = CORES[c.cor] ? c.cor : 'roxo', p = CORES[k]
  return { bg: `linear-gradient(135deg,${p[1]} 0%,${p[2]} 100%)`, dk: !!p[3], tex: TEX[k] || '', tx: k === 'croma' ? '#5b1a9e' : '' }
}
export function lerCartao(d, c) {
  c.nome = d.nome || c.nome; c.cor = d.cor || 'roxo'; c.banco = d.banco || ''; c.bandeira = d.bandeira || ''; c.titular = String(d.titular || '').trim().toUpperCase()
  c.venc = Math.min(31, Math.max(1, parseInt(d.venc) || c.venc || 1))
  let f = parseInt(d.fech); if (!f) { f = c.venc - 7; if (f < 1) f += 30 }
  c.fech = Math.min(31, f); c.limite = num(d.limite); c.final = String(d.final || '').replace(/\D/g, '').slice(-4)
  return c
}

/* ---------- contas e fluxo ---------- */
export function contasDoMes(S, m) {
  const out = []
  S.contas.forEach(c => {
    const pago = c.pagos[m] != null, valor = pago ? c.pagos[m] : c.valor
    if (c.tipo === 'fixa') { if (c.inicio <= m) out.push({ k: 'c', id: c.id, desc: c.desc, valor, dia: c.dia, info: c.cat + ' · fixa', pago }) }
    else if (c.data.slice(0, 7) === m) out.push({ k: 'c', id: c.id, desc: c.desc, valor, dia: +c.data.slice(8), info: c.vencOriginal ? `${c.cat} · antecipada (vencia ${dBR(c.vencOriginal)})` : c.cat + (c.semanal ? ' · toda semana' : ''), pago })
  })
  S.emprestimos.forEach(e => {
    const n = diffM(e.inicio, m), p = e.pagasAntes + n + 1
    ;(e.antec || []).filter(a => a.data.slice(0, 7) === m).forEach(a => out.push({ k: 'a', id: a.id, desc: e.nome, valor: a.valor, dia: +a.data.slice(8), info: `Empréstimo · ${a.parcelas.length} parcela(s) antecipada(s)`, pago: true }))
    if (n >= 0 && p <= e.total && !antecipada(e, p)) { const pago = e.pagos[m] != null; out.push({ k: 'e', id: e.id, desc: e.nome, valor: pago ? e.pagos[m] : e.parcela, dia: e.dia, info: `Empréstimo · parcela ${p}/${e.total}`, pago }) }
  })
  S.cartoes.forEach(c => {
    const pago = c.pagos[m] != null, v = pago ? c.pagos[m] : fatura(S, c.id, m)
    if (v > 0 || pago) out.push({ k: 'f', id: c.id, desc: 'Fatura ' + c.nome, valor: v, dia: c.venc, info: pago && restosDaFatura(S, c.id, m).length ? 'Cartão · paga em parte' : `Cartão · fecha dia ${c.fech}`, pago })
  })
  return out.sort((a, b) => a.dia - b.dia)
}

/** Mês que a entrada paga. Quase sempre é o da data; o salário do dia 30/12, por exemplo, tem mes = janeiro. */
export const mesEnt = x => x.mes || x.data.slice(0, 7)

/** Guardar numa meta tira do saldo do mês e retirar devolve. Não mexem no saldo: o que veio direto do Uber
 *  (nunca passou por ele) e o que foi marcado `fora` (já estava guardado, ou foi gasto direto da caixinha). */
export const mexeNoSaldo = x => !x.uberId && !x.fora
export const guardadoNoMes = (S, m) => soma(S.movs.filter(x => mexeNoSaldo(x) && x.data.slice(0, 7) === m))

export function resumo(S, m) {
  const ent = S.entradas.filter(x => mesEnt(x) === m)
  const sal = soma(ent.filter(x => x.tipo === 'salario')), ub = soma(ent.filter(x => x.tipo === 'uber')), ext = soma(ent) - sal - ub
  const g = soma(S.gastos.filter(x => x.data.slice(0, 7) === m))
  const cs = contasDoMes(S, m), pagas = soma(cs.filter(c => c.pago)), aPagar = soma(cs.filter(c => !c.pago))
  const entrou = sal + ub + ext, saiu = g + pagas, guardado = guardadoNoMes(S, m), saldo = entrou - saiu - guardado
  const aReceber = soma(recebiveis(S, m).filter(r => !r.recebido))
  return { sal, ub, ext, g, cs, pagas, aPagar, aReceber, entrou, saiu, guardado, saldo, previsto: saldo - aPagar + aReceber }
}

/* ---------- contas divididas ----------
 * Quem paga a conta é você, então ela entra pelo valor cheio. A parte dos outros é "a receber":
 * quando pagam, vira uma entrada 'reembolso' com `ref` apontando pro que foi pago (apagou a entrada, volta a ficar em aberto).
 * div = { modo: 'igual' | 'valor', eu: você também paga?, pessoas: [{ id, nome, valor? }], desde?: mês }
 */
/** Quanto cada pessoa paga de `total`. `vezes`: nº de parcelas, porque no modo 'valor' o combinado é da compra toda. */
export function partes(div, total, vezes = 1) {
  if (!div) return []
  const n = div.pessoas.length + (div.eu ? 1 : 0)
  let resta = total
  return div.pessoas.map(p => {
    const v = Math.max(0, Math.min(resta, Math.round((div.modo === 'valor' ? p.valor / vezes : total / n) * 100) / 100))
    resta -= v
    return { ...p, valor: v }
  })
}

/** O que os outros te devem (ou já pagaram) das contas, faturas e gastos do mês. */
export function recebiveis(S, m) {
  const pagos = new Map(S.entradas.filter(e => e.ref).map(e => [e.ref, e])), out = []
  const add = (ref, div, total, vezes, x) => partes(div, total, vezes).forEach(p => {
    const e = pagos.get(`${ref}:${p.id}`)
    if (e || p.valor > 0) out.push({ ...x, ref: `${ref}:${p.id}`, pessoa: p.nome, valor: e ? e.valor : p.valor, mes: m, recebido: !!e })
  })
  S.contas.filter(c => c.div).forEach(c => {
    const fixa = c.tipo === 'fixa'
    if (fixa ? c.inicio > m || (c.div.desde || '') > m : c.data.slice(0, 7) !== m) return
    add(`c:${c.id}:${fixa ? m : 'u'}`, c.div, c.pagos[m] ?? c.valor, 1, { tipo: 'c', fixa, item: c.id, conta: 'c' + c.id, desc: c.desc, data: fixa ? diaMes(m, c.dia) : c.data })
  })
  S.cartoes.forEach(c => itensFatura(S, c.id, m).filter(x => x.div).forEach(x =>
    add(`x:${x.id}:${x.n}`, x.div, x.parcela, x.parcelas, { tipo: 'x', item: x.id, conta: 'f' + c.id, cartao: c.nome, desc: x.desc + (x.parcelas > 1 ? ` (${x.n}/${x.parcelas})` : ''), data: diaMes(m, c.venc) })))
  S.gastos.filter(g => g.div && g.data.slice(0, 7) === m).forEach(g =>
    add(`g:${g.id}`, g.div, g.valor, 1, { tipo: 'g', item: g.id, conta: 'g' + g.id, desc: g.desc, data: g.data }))
  return out
}

/** Tudo que ainda está em aberto: do passado até a última parcela. Conta fixa só até o mês atual. */
export function abertosReceber(S) {
  const cur = mesAtual(), so = l => l.filter(x => x.div)
  const d = { ...S, contas: so(S.contas), compras: so(S.compras), gastos: so(S.gastos) }
  const ms = [cur, ...d.gastos.map(g => g.data.slice(0, 7)),
    ...d.contas.map(c => c.tipo !== 'fixa' ? c.data.slice(0, 7) : [c.inicio, c.div.desde || ''].sort()[1]),
    ...d.compras.flatMap(x => { const m0 = fatura1(S.cartoes.find(c => c.id === x.cartao), x); return [m0, addM(m0, x.parcelas - 1)] })].sort()
  const out = []
  for (let m = ms[0]; m <= ms[ms.length - 1]; m = addM(m, 1)) out.push(...recebiveis(d, m).filter(r => !r.recebido && (m <= cur || !r.fixa)))
  return out.sort((a, b) => a.data.localeCompare(b.data))
}

/** A pessoa pagou: entra no caixa hoje. Muta o rascunho. */
export function receber(d, r) {
  if (d.entradas.some(e => e.ref === r.ref)) return
  d.entradas.push({ id: uid(), tipo: 'reembolso', desc: `${r.pessoa} · ${r.desc}`, valor: r.valor, data: hoje(), ref: r.ref })
}

/** Texto curto pra linha da conta: quem deve, ou que já pagaram. */
export function notaReceber(rs) {
  if (!rs.length) return null
  const ab = rs.filter(r => !r.recebido), nomes = [...new Set((ab.length ? ab : rs).map(r => r.pessoa))].join(', ')
  const v = soma(ab.length ? ab : rs).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  return ab.length ? `a receber ${v} · ${nomes}` : `recebido ${v} · ${nomes}`
}

/** Marca/desmarca uma conta, parcela de empréstimo ('e') ou fatura ('f') como paga. Muta o rascunho. */
export function togglePago(d, k, id, m) {
  const o = d[{ c: 'contas', e: 'emprestimos', f: 'cartoes' }[k]].find(x => x.id === id)
  if (o.pagos[m] != null) {
    delete o.pagos[m]
    if (k === 'f') d.compras = d.compras.filter(x => !(x.cartao === id && x.deFatura === m))
  }
  else o.pagos[m] = k === 'e' ? o.parcela : k === 'f' ? fatura(d, o.id, m) : o.valor
}

/* ---------- contas futuras agrupadas (ex.: IPVA 1/3, 2/3, 3/3 num card só) ---------- */
export const nomeSerie = c => c.desc.replace(/\s*\(\d+\/\d+\)$/, '')
export const parcelaSerie = c => (c.desc.match(/\((\d+\/\d+)\)$/) || [])[1] || ''
const chaveSerie = c => c.grupo || nomeSerie(c) + '|' + c.cat
export const contaPaga = c => c.pagos[c.data.slice(0, 7)] != null

/** Conta que repete toda semana, no mesmo dia: uma conta avulsa por semana, todas no mesmo grupo. */
export const contasSemanais = (c, inicio, n) => {
  const grupo = uid()
  return Array.from({ length: n }, (_, i) => ({ ...structuredClone(c), id: uid(), grupo, tipo: 'unica', semanal: true, data: addDias(inicio, i * 7), pagos: {} }))
}

/** Séries de contas avulsas que ainda têm alguma parcela futura em aberto. `antes`: parcelas pagas antes de lançar no app. */
export function seriesFuturas(S) {
  const cur = mesAtual(), map = {}
  S.contas.filter(c => c.tipo === 'unica').forEach(c => { (map[chaveSerie(c)] ||= []).push(c) })
  return Object.values(map)
    .filter(itens => itens.some(c => c.data.slice(0, 7) > cur && !contaPaga(c)))
    .map(itens => {
      itens.sort((a, b) => (a.vencOriginal || a.data).localeCompare(b.vencOriginal || b.data))
      const abertas = itens.filter(c => !contaPaga(c))
      return { nome: nomeSerie(itens[0]), cat: itens[0].cat, itens, abertas, falta: soma(abertas), pagas: itens.length - abertas.length + (itens[0].antes || 0), total: itens.length + (itens[0].antes || 0), prox: abertas[0]?.data || '9999' }
    })
    .sort((a, b) => a.prox.localeCompare(b.prox))
}

/** Pagar antes do vencimento: a conta passa a sair do caixa de hoje. Muta o rascunho. */
export function anteciparConta(d, id) {
  const x = d.contas.find(c => c.id === id), h = hoje()
  x.vencOriginal = x.data; x.data = h; x.pagos = { [h.slice(0, 7)]: x.valor }
}
export function desfazerAntecipacao(d, id) {
  const x = d.contas.find(c => c.id === id)
  x.data = x.vencOriginal; delete x.vencOriginal; x.pagos = {}
}

/* ---------- caixinhas, uber, empréstimos, moto ---------- */
export const saldoCx = (S, id) => soma(S.movs.filter(x => x.cx === id))
export const ultimasSemanas = (S, n = 4) => [...S.uber].sort((a, b) => b.data.localeCompare(a.data)).slice(0, n)
export const ritmoCx = (S, id) => { const w = ultimasSemanas(S); return w.length ? w.reduce((t, x) => t + (x.dist[id] || 0), 0) / w.length : 0 }

/* ---------- empréstimos ----------
 * A parcela nº p vence no mês inicio + (p - pagasAntes - 1).
 * antec = [{ id, data, valor, parcelas: [nº…] }]: parcelas pagas antes da hora. Elas somem do mês em que venceriam
 * e o que foi pago (com desconto, se teve) sai do caixa no mês do pagamento.
 */
const antecipada = (e, p) => (e.antec || []).some(a => a.parcelas.includes(p))
/** Parcelas ainda não pagas, em ordem: [{ p, m }]. */
export function parcelasAbertas(e) {
  const out = []
  for (let p = e.pagasAntes + 1; p <= e.total; p++) {
    const m = addM(e.inicio, p - e.pagasAntes - 1)
    if (e.pagos[m] == null && !antecipada(e, p)) out.push({ p, m })
  }
  return out
}
export const restantesEmp = e => parcelasAbertas(e).length
/** Mês da última parcela em aberto (null se já quitou). */
export const fimEmp = e => parcelasAbertas(e).at(-1)?.m ?? null
/** Menor total possível sem perder parcela já paga. */
export const minTotalEmp = e => Math.max(e.pagasAntes + 1, ...Object.keys(e.pagos).map(m => e.pagasAntes + diffM(e.inicio, m) + 1), ...(e.antec || []).flatMap(a => a.parcelas))
/** Quais parcelas uma antecipação quita: 'fim' (as últimas, encurta o empréstimo) ou 'prox' (as próximas). */
export const escolherAntec = (e, qtd, quais) => { const ab = parcelasAbertas(e); return quais === 'fim' ? ab.slice(Math.max(0, ab.length - qtd)) : ab.slice(0, qtd) }
/** Muta o rascunho. */
export function anteciparEmp(e, { qtd, quais, ps, valor, data }) {
  const parcelas = ps || escolherAntec(e, qtd, quais).map(x => x.p), m = addM(e.inicio, parcelas[0] - e.pagasAntes - 1)
  // uma parcela só, paga no próprio mês: é pagamento normal, com o valor que saiu
  if (parcelas.length === 1 && m === data.slice(0, 7)) { e.pagos[m] = valor; return }
  ;(e.antec ||= []).push({ id: uid(), data, valor, parcelas, cheio: Math.round(parcelas.length * e.parcela * 100) / 100 })
}
/** Quanto economizou pagando adiantado. `cheio`: o que as parcelas custariam (antes não era guardado). */
export const descontoAntec = (e, a) => Math.max(0, (a.cheio ?? a.parcelas.length * e.parcela) - a.valor)
/** Todas as parcelas: [{ p, m, data, status: 'antes' | 'paga' | 'aberta', valor, antec? }]. */
export const parcelasEmp = e => Array.from({ length: e.total }, (_, i) => {
  const p = i + 1, m = addM(e.inicio, p - e.pagasAntes - 1), a = (e.antec || []).find(a => a.parcelas.includes(p)), base = { p, m, data: diaMes(m, e.dia) }
  return p <= e.pagasAntes ? { ...base, status: 'antes', valor: e.parcela } : a ? { ...base, status: 'paga', valor: a.valor / a.parcelas.length, antec: a }
    : e.pagos[m] != null ? { ...base, status: 'paga', valor: e.pagos[m] } : { ...base, status: 'aberta', valor: e.parcela }
})

export const custoKm = S => S.moto.itens.reduce((t, i) => t + (i.intervalo ? i.custo / i.intervalo : 0), 0)

/* ---------- previsão: quanto o Uber precisa render por semana ---------- */
const DIA = 864e5
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / DIA)
/** Quantas segundas (dia que o Uber paga) existem depois de `h` até `d`, contando o próprio `d`. */
const proxSegunda = h => somaDias(h, (8 - new Date(h + 'T12:00').getDay()) % 7 || 7)
const segundasAte = (h, d) => { const n = diasEntre(proxSegunda(h), d); return n < 0 ? 0 : Math.floor(n / 7) + 1 }
export const somaDias = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10) }

/** O que tem hoje pras contas: tudo que já entrou (de qualquer mês, mesmo marcado pros próximos) − gastos, contas pagas e o
 *  que foi pras metas. Soma desde o primeiro lançamento, pra sobra de um mês não sumir na virada. */
export function caixaHoje(S) {
  const cur = mesAtual()
  const ate = x => x.data.slice(0, 7) <= cur
  let v = soma(S.entradas.filter(x => mesEnt(x) <= cur || x.data <= hoje())) - soma(S.gastos.filter(ate)) - soma(S.movs.filter(x => mexeNoSaldo(x) && ate(x)))
  const pagos = [...S.contas, ...S.emprestimos, ...S.cartoes].flatMap(o => Object.keys(o.pagos)), antec = S.emprestimos.flatMap(e => (e.antec || []).map(a => a.data.slice(0, 7)))
  for (let m = [cur, ...pagos, ...antec].sort()[0]; m <= addM(cur, 12); m = addM(m, 1)) v -= soma(contasDoMes(S, m).filter(c => c.pago))
  return Math.round(v * 100) / 100
}

/** Todo o dinheiro que tem: o livre pras contas + o guardado nas metas. */
export function totalHoje(S) {
  const livre = caixaHoje(S), metas = Math.round(S.caixinhas.filter(c => c.tipo !== 'caixa').reduce((t, c) => t + saldoCx(S, c.id), 0) * 100) / 100
  return { livre, metas, total: Math.round((livre + metas) * 100) / 100 }
}

/** Salário que paga as contas do mês `m`: que dia cai e se já foi lançado. Com salarioAntes, cai no fim do mês anterior. */
export function salarioDe(S, m) {
  const { salario, diaSalario, salarioAntes } = S.config
  const data = diaMes(salarioAntes ? addM(m, -1) : m, diaSalario || 5)
  const ls = S.entradas.filter(x => x.tipo === 'salario')
  const perto = salarioAntes ? soma(ls.filter(x => !x.mes && x.data >= somaDias(data, -7) && x.data <= somaDias(data, 7))) : 0
  return { m, data, lancado: ls.some(x => mesEnt(x) === m) || (salario > 0 && perto >= salario / 2) }
}

/** Quanto guardar por semana em cada meta pra chegar na data dela. */
export function metasSemana(S) {
  const h = hoje()
  return S.caixinhas.filter(c => c.tipo !== 'caixa').map(c => {
    const falta = Math.max(0, (c.meta || 0) - saldoCx(S, c.id))
    const semanas = c.data ? Math.max(1, segundasAte(h, c.data)) : 0
    return { c, falta, semanas, porSemana: falta && semanas ? Math.ceil(falta / semanas * 100) / 100 : 0 }
  })
}

/** Média mensal dos gastos do dia a dia nos últimos 3 meses fechados (sem os gastos do Uber, que já saem do lucro). */
export function mediaGastos(S) {
  const cur = mesAtual()
  const tot = [1, 2, 3].map(i => addM(cur, -i)).map(m => soma(S.gastos.filter(g => !g.uberId && g.data.slice(0, 7) === m).map(g => ({ valor: g.valor - soma(partes(g.div, g.valor)) })))).filter(v => v > 0)
  return tot.length ? tot.reduce((a, b) => a + b, 0) / tot.length : 0
}

/** Médias das últimas semanas do Uber: % de gastos sobre o bruto e lucro por hora. */
export function mediasUber(S) {
  const w = ultimasSemanas(S), b = w.reduce((t, x) => t + x.bruto, 0)
  const g = w.reduce((t, x) => t + (x.comb || 0) + (x.outros || 0), 0), l = w.reduce((t, x) => t + x.lucro, 0), h = w.reduce((t, x) => t + (x.horas || 0), 0)
  return { semanas: w.length, pctGastos: b ? g / b : null, porHora: h ? l / h : null }
}

/**
 * Quanto o Uber precisa pôr nas contas por semana pra pagar tudo até o fim do mês `alvo`.
 * Simula o caixa dia a dia: começa com `caixa` (o que tem hoje), soma o salário no dia que cai,
 * tira cada conta/fatura/parcela no vencimento (atrasadas = hoje) e os gastos do dia a dia distribuídos por dia.
 * Com `contarReceber`, a parte dos outros nas contas divididas entra no vencimento (o que já venceu e não pagaram fica de fora).
 * O Uber cai toda segunda, a partir da próxima (o de hoje, se for segunda, já conta no caixa).
 * `salarioCaiu`: { mês: true/false } corrige o palpite de se o salário daquele mês já está no caixa. Acha o menor valor semanal que nunca deixa o caixa negativo
 * num vencimento. O que vence antes da 1ª semana fechar e o caixa não cobre vira `urgente`.
 */
export function previsaoUber(S, alvo, { caixa = 0, gastosMes = 0, contarReceber = false, salarioCaiu = {} } = {}) {
  const h = hoje(), cur = mesAtual(), fim = diaMes(alvo, 31), porDia = gastosMes / 30
  const ev = []
  let aReceber = 0
  for (let m = cur; m <= alvo; m = addM(m, 1)) {
    contasDoMes(S, m).filter(c => !c.pago && c.valor > 0).forEach(c => {
      const venc = diaMes(m, c.dia)
      ev.push({ tipo: 'conta', k: c.k, id: c.id, desc: c.desc, info: c.info, valor: c.valor, venc, data: venc < h ? h : venc, atrasada: venc < h, mes: m })
    })
    recebiveis(S, m).filter(r => !r.recebido && r.tipo !== 'g' && r.data >= h).forEach(r => {
      aReceber += r.valor
      if (contarReceber) ev.push({ tipo: 'receber', desc: `${r.pessoa} te paga`, info: r.desc, valor: r.valor, venc: r.data, data: r.data, mes: m })
    })
    const sal = salarioDe(S, m), d = sal.data
    if (S.config.salario > 0 && !(salarioCaiu[m] ?? sal.lancado) && !(S.config.salarioAntes && d < h)) {
      ev.push({ tipo: 'salario', desc: 'Salário', valor: S.config.salario, venc: d, data: d < h ? h : d, mes: m })
    }
  }
  // mesmo dia: o que entra vem antes das contas
  ev.sort((a, b) => a.data.localeCompare(b.data) || (a.tipo !== 'conta' ? -1 : 1) - (b.tipo !== 'conta' ? -1 : 1))

  const contas = ev.filter(e => e.tipo === 'conta'), salarios = ev.filter(e => e.tipo === 'salario')
  const totContas = contas.reduce((t, e) => t + e.valor, 0), totSal = salarios.reduce((t, e) => t + e.valor, 0)
  const semanasAte = d => segundasAte(h, d)
  const gastosAte = d => porDia * Math.max(0, diasEntre(h, d))
  const falta = d => ev.reduce((t, e) => e.data <= d ? t + (e.tipo === 'conta' ? e.valor : -e.valor) : t, 0) + gastosAte(d) - caixa

  // pontos de checagem: cada vencimento + o último dia do mês alvo
  const pontos = [...new Set([...contas.map(e => e.data), fim])].sort()
  let urgente = 0 // o que vence antes da 1ª semana do Uber fechar e o caixa não cobre
  pontos.forEach(d => { if (semanasAte(d) === 0) urgente = Math.max(urgente, falta(d)) })

  // req[k] = quanto o Uber precisa ter colocado, no acumulado, até o fim da semana k
  const K = semanasAte(fim), req = Array(K + 1).fill(-Infinity), quem = Array(K + 1).fill(null)
  pontos.forEach(d => { const k = semanasAte(d), v = falta(d) - urgente; if (k && v > req[k]) { req[k] = v; quem[k] = d } })

  // plano com o menor valor semanal possível em cada fase: acha o vencimento que mais aperta,
  // divide igual até ele, e recomeça dali (os valores só caem de uma fase pra outra)
  const plano = Array(K).fill(0), fases = []
  for (let s0 = 0, c = 0; s0 < K;) {
    let best = 0, bk = 0
    for (let k = s0 + 1; k <= K; k++) {
      if (req[k] === -Infinity) continue
      const r = (req[k] - c) / (k - s0)
      if (r > best + 1e-9 || (r > 1e-9 && Math.abs(r - best) <= 1e-9)) { best = r; bk = k }
    }
    if (best <= 1e-9) { if (s0 < K) fases.push({ de: s0 + 1, ate: K, valor: 0 }); break }
    best = Math.ceil(best * 100) / 100 // arredonda pra cima no centavo: nunca falta
    for (let k = s0 + 1; k <= bk; k++) plano[k - 1] = best
    fases.push({ de: s0 + 1, ate: bk, valor: best, aperto: quem[bk] })
    c += best * (bk - s0); s0 = bk
  }
  const acum = k => plano.slice(0, k).reduce((t, v) => t + v, 0)
  const totalUber = acum(K)

  // caixa projetado logo depois de cada evento, seguindo o plano (nunca fica negativo)
  const linha = ev.map(e => ({ ...e, saldo: urgente + acum(semanasAte(e.data)) - falta(e.data) }))
  const semanas = plano.map((valor, i) => {
    // cai na segunda `cai`, pelo que rodou de `ini` a `ate` (domingo), e segura as contas até a segunda seguinte
    const cai = somaDias(proxSegunda(h), 7 * i)
    return { n: i + 1, cai, ini: i ? somaDias(cai, -7) : h, ate: somaDias(cai, -1), valor, acumulado: acum(i + 1), vencem: contas.filter(e => e.data >= cai && e.data < somaDias(cai, 7)) }
  })
  const antes = contas.filter(e => e.data < proxSegunda(h)) // vencem antes do próximo pagamento do Uber
  const sobraFim = urgente + totalUber - falta(fim)
  return { h, fim, ev, linha, contas, salarios, aReceber, totContas, totSal, gastosTot: gastosAte(fim), urgente: Math.max(0, urgente), porSemana: plano[0] || 0, maxSemana: Math.max(0, ...plano), fases, plano, K, totalUber, semanas, antes, sobraFim, caixa }
}

/* ---------- dica: como fechar as contas ---------- */
/** Quanto o Uber costuma render por semana: média das semanas registradas ou, sem elas, das entradas com "uber" no nome. */
export function uberPorSemana(S) {
  const w = ultimasSemanas(S)
  if (w.length) return Math.max(0, w.reduce((t, x) => t + x.lucro, 0) / w.length)
  const desde = somaDias(hoje(), -35), e = S.entradas.filter(x => /uber/i.test(x.desc) && x.data >= desde)
  return e.length ? soma(e) / e.length : 0
}

/**
 * Plano pra chegar ao fim do mês `alvo`. Só a fatura do cartão aceita pagamento em parte, então as outras contas são
 * reservadas primeiro e cada fatura recebe o máximo que não faz faltar pra nada que vence depois.
 * Quando não dá pra todas, tenta 15% de cada (o mínimo mais comum) e põe o resto na de juros maiores (ou na que vence antes).
 * buraco: quanto falta pras contas mesmo sem pagar cartão nenhum, e buracoEm, o dia em que falta.
 */
export function planoFechar(S, alvo, { caixa = 0, uber = 0, gastosMes = 0 } = {}) {
  const { h, fim, ev } = previsaoUber(S, alvo, { caixa, gastosMes, contarReceber: true }), c100 = v => Math.round(v * 100)
  const linha = ev.map(e => ({ ...e }))
  if (uber > 0) for (let d = proxSegunda(h); d <= fim; d = somaDias(d, 7)) linha.push({ tipo: 'uber', desc: 'Uber da semana', valor: uber, venc: d, data: d })
  linha.sort((a, b) => a.data.localeCompare(b.data) || (a.tipo === 'conta') - (b.tipo === 'conta'))
  const faturas = linha.filter(e => e.k === 'f')
  faturas.forEach(e => { e.pagar = 0 })
  // tudo em centavos, pra soma não deixar resto
  const gastos = d => Math.round(c100(gastosMes) / 30 * Math.max(0, diasEntre(h, d)))
  const saldo = d => linha.reduce((t, e) => e.data > d ? t : t + (e.k === 'f' ? -c100(e.pagar) : e.tipo === 'conta' ? -c100(e.valor) : c100(e.valor)), c100(caixa)) - gastos(d)
  // o caixa só fica mais apertado num dia de conta ou na véspera de entrar dinheiro
  const pontos = [...new Set([...linha.flatMap(e => e.tipo === 'conta' ? [e.data] : [e.data, somaDias(e.data, -1)]), fim])].filter(d => d >= h).sort()
  const base = pontos.map(d => [d, saldo(d)]), pior = base.reduce((a, b) => b[1] < a[1] ? b : a)
  const encher = (e, ate) => {
    const folga = Math.min(...pontos.filter(d => d >= e.data).map(saldo))
    e.pagar = (c100(e.pagar) + Math.max(0, Math.min(folga, ate - c100(e.pagar)))) / 100
  }
  faturas.forEach(e => encher(e, Math.ceil(c100(e.valor) * .15)))
  const juros = e => S.cartoes.find(c => c.id === e.id)?.juros || 0
  ;[...faturas].sort((a, b) => juros(b) - juros(a)).forEach(e => encher(e, c100(e.valor)))
  faturas.forEach(e => { e.fica = (c100(e.valor) - c100(e.pagar)) / 100 })
  let v = c100(caixa)
  linha.forEach(e => { v += e.k === 'f' ? -c100(e.pagar) : e.tipo === 'conta' ? -c100(e.valor) : c100(e.valor); e.saldo = (v - gastos(e.data)) / 100 })
  return {
    h, fim, alvo, caixa, uber, gastosMes, linha, sobra: saldo(fim) / 100, falta: faturas.reduce((t, e) => t + c100(e.fica), 0) / 100,
    buraco: pior[1] < 0 ? -pior[1] / 100 : 0, buracoEm: pior[1] < 0 ? pior[0] : null,
  }
}

/** O que vai pra IA: só o necessário pro conselho, sem ids nem o nome de quem deve. */
export function fatosDica(S, p) {
  const u = previsaoUber(S, p.alvo, { caixa: p.caixa, gastosMes: p.gastosMes, contarReceber: true }), r2 = v => Math.round(v * 100) / 100
  return {
    hoje: p.h, ate: p.fim, dinheiro_hoje: p.caixa, gastos_dia_a_dia_no_mes: p.gastosMes, uber_por_semana_estimado: p.uber,
    guardado_nas_metas: r2(S.caixinhas.filter(c => c.tipo !== 'caixa').reduce((t, c) => t + saldoCx(S, c.id), 0)),
    entradas: p.linha.filter(e => e.tipo !== 'conta').map(e => ({ data: e.data, tipo: { uber: 'Uber', salario: 'Salário', receber: 'Alguém paga a parte dele numa conta dividida' }[e.tipo], valor: r2(e.valor) })),
    contas: p.linha.filter(e => e.tipo === 'conta').map(e => ({
      nome: e.desc, vence: e.venc, ...(e.atrasada && { atrasada: true }), valor: r2(e.valor), dinheiro_depois_dela: e.saldo,
      ...(e.k === 'f' && { cartao: true, pagar: e.pagar, fica: e.fica, juros_rotativo_ao_mes_pct: S.cartoes.find(c => c.id === e.id)?.juros || 'não informado' }),
    })),
    falta_nas_faturas: p.falta, falta_ate_nas_contas_fixas: p.buraco, ...(p.buraco && { dia_em_que_falta: p.buracoEm }), sobra_no_fim: p.sobra,
    uber_por_semana_pra_pagar_tudo: r2(u.porSemana), falta_antes_do_proximo_pagamento_do_uber: r2(u.urgente),
  }
}
