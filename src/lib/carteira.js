/**
 * Carteira: o dinheiro em espécie. Não muda quanto você tem no total (o caixa do Buckme continua um só);
 * só diz quanto desse total está no bolso e quanto está no banco/Pix.
 *
 * Entra na carteira: entrada em espécie, saque, o começo da carteira e a parte do Uber recebida em dinheiro.
 * Sai: gasto em espécie e depósito.
 * S.carteira = [{ id, tipo: 'inicio' | 'saque' | 'deposito' | 'uber', valor, data, uberId? }]
 */
import { hoje, soma, uid } from './format'

export const emEspecie = x => x.forma === 'especie'

export const TIPO_CART = { inicio: 'Começo da carteira', saque: 'Saque', deposito: 'Depósito no banco', uber: 'Uber pago em dinheiro' }
const sinal = m => (m.tipo === 'deposito' ? -1 : 1)

/** Já usa a carteira? (sem isso, a tela inicial nem fala dela) */
export const usaCarteira = S => S.carteira.length > 0 || S.gastos.some(emEspecie) || S.entradas.some(emEspecie)

/** Quanto tem em espécie até `ate` (hoje, por padrão). */
export function saldoCarteira(S, ate = hoje()) {
  const ok = x => x.data <= ate
  const v = soma(S.entradas.filter(x => emEspecie(x) && ok(x))) - soma(S.gastos.filter(x => emEspecie(x) && ok(x)))
    + S.carteira.filter(ok).reduce((t, m) => t + sinal(m) * m.valor, 0)
  return Math.round(v * 100) / 100
}

/** Tudo que mexeu na carteira, do mais novo pro mais velho: { id, col, desc, valor (com sinal), data } */
export function movimentosCarteira(S) {
  return [
    ...S.entradas.filter(emEspecie).map(x => ({ id: x.id, col: 'entradas', desc: x.desc, valor: x.valor, data: x.data, uber: !!x.uberId })),
    ...S.gastos.filter(emEspecie).map(x => ({ id: x.id, col: 'gastos', desc: x.desc, cat: x.cat, valor: -x.valor, data: x.data, uber: !!x.uberId })),
    ...S.carteira.map(m => ({ id: m.id, col: 'carteira', tipo: m.tipo, desc: TIPO_CART[m.tipo], valor: sinal(m) * m.valor, data: m.data, uber: !!m.uberId })),
  ].sort((a, b) => b.data.localeCompare(a.data) || 0)
}

/**
 * "Contei as notas": acerta a carteira pro valor contado. A diferença vira gasto (sumiu sem anotar) ou entrada
 * (tinha mais do que o app sabia), em espécie, pra o total do Buckme também ficar certo. Muta o rascunho.
 * Devolve a diferença (negativa = faltava dinheiro).
 */
export function conferirCarteira(d, contado, data = hoje()) {
  const dif = Math.round((contado - saldoCarteira(d, data)) * 100) / 100
  if (dif < 0) d.gastos.push({ id: uid(), desc: 'Gasto sem anotar (carteira)', valor: -dif, cat: 'Outros', data, forma: 'especie', ajuste: true })
  if (dif > 0) d.entradas.push({ id: uid(), tipo: 'outro', desc: 'Sobrou na carteira', valor: dif, data, forma: 'especie', ajuste: true })
  return dif
}
