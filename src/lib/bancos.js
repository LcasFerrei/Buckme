/**
 * Bancos conhecidos: o selo do cartão sai daqui.
 * `re` reconhece o banco pelo nome do cartão ("Nubank Croma" -> nubank).
 * `marca` é o texto do selo; `bg`/`tx` são as cores da marca; `sub` é um traço de destaque opcional.
 * Logo oficial: arquivo em public/bancos/<id>.svg (baixados do Wikimedia Commons). Os ids em COM_LOGO usam o arquivo;
 * os outros mostram o selo com o nome nas cores da marca.
 */
export const COM_LOGO = new Set(['nubank', 'santander', 'inter', 'nomad', 'caixa', 'amazon', 'itau', 'bradesco', 'bb', 'c6', 'picpay',
  'btg', 'xp', 'pan', 'will', 'magalu', 'sicredi', 'sicoob', 'banrisul', 'pagbank'])
export const BANCOS = [
  { id: 'nubank', nome: 'Nubank', re: /\bnu(bank)?\b|nubank/i, marca: 'nu', bg: '#820AD1', tx: '#fff', estilo: 'nu' },
  { id: 'santander', nome: 'Santander', re: /santander/i, marca: 'santander', bg: '#EC0000', tx: '#fff' },
  { id: 'inter', nome: 'Inter', re: /\binter\b|banco inter/i, marca: 'inter', bg: '#FF7A00', tx: '#fff' },
  { id: 'nomad', nome: 'Nomad', re: /nomad/i, marca: 'nomad', bg: '#FFD400', tx: '#111' },
  { id: 'caixa', nome: 'Caixa', re: /caixa|\bcef\b/i, marca: 'CAIXA', bg: '#005CA9', tx: '#fff', sub: '#F39200', estilo: 'up' },
  { id: 'mercadopago', nome: 'Mercado Pago', re: /mercado\s*pago|\bmp\b/i, marca: 'mercado pago', bg: '#00B1EA', tx: '#fff' },
  { id: 'amazon', nome: 'Amazon', re: /amazon/i, marca: 'amazon', bg: '#232F3E', tx: '#fff', sub: '#FF9900' },
  { id: 'itau', nome: 'Itaú', re: /ita[uú]|personnalit/i, marca: 'itaú', bg: '#EC7000', tx: '#fff' },
  { id: 'bradesco', nome: 'Bradesco', re: /bradesco/i, marca: 'bradesco', bg: '#CC092F', tx: '#fff' },
  { id: 'bb', nome: 'Banco do Brasil', re: /banco do brasil|\bbb\b|ourocard/i, marca: 'BB', bg: '#FCFC30', tx: '#0038A8', estilo: 'up' },
  { id: 'c6', nome: 'C6 Bank', re: /\bc6\b/i, marca: 'C6', bg: '#1a1a1a', tx: '#fff', estilo: 'up' },
  { id: 'picpay', nome: 'PicPay', re: /pic\s*pay/i, marca: 'picpay', bg: '#11C76F', tx: '#fff' },
  { id: 'neon', nome: 'Neon', re: /\bneon\b/i, marca: 'neon', bg: '#00A3FF', tx: '#fff' },
  { id: 'next', nome: 'Next', re: /\bnext\b/i, marca: 'next', bg: '#00E36A', tx: '#111' },
  { id: 'btg', nome: 'BTG Pactual', re: /\bbtg\b/i, marca: 'btg', bg: '#0F2B5B', tx: '#fff' },
  { id: 'xp', nome: 'XP', re: /\bxp\b/i, marca: 'XP', bg: '#111', tx: '#FFD200', estilo: 'up' },
  { id: 'pan', nome: 'Banco Pan', re: /\bpan\b/i, marca: 'pan', bg: '#00AEEF', tx: '#fff' },
  { id: 'will', nome: 'Will Bank', re: /\bwill\b/i, marca: 'will', bg: '#FFD100', tx: '#111' },
  { id: 'magalu', nome: 'Magalu', re: /magalu|magazine/i, marca: 'magalu', bg: '#0086FF', tx: '#fff' },
  { id: 'carrefour', nome: 'Carrefour', re: /carrefour|atacad[aã]o/i, marca: 'carrefour', bg: '#1E5BC6', tx: '#fff' },
  { id: 'porto', nome: 'Porto Bank', re: /\bporto\b/i, marca: 'porto', bg: '#0046C0', tx: '#fff' },
  { id: 'sicredi', nome: 'Sicredi', re: /sicredi/i, marca: 'sicredi', bg: '#3FA110', tx: '#fff' },
  { id: 'sicoob', nome: 'Sicoob', re: /sicoob/i, marca: 'sicoob', bg: '#003641', tx: '#00AE9D' },
  { id: 'banrisul', nome: 'Banrisul', re: /banrisul/i, marca: 'banrisul', bg: '#0A4B9C', tx: '#fff' },
  { id: 'original', nome: 'Banco Original', re: /\boriginal\b/i, marca: 'original', bg: '#00A859', tx: '#fff' },
  { id: 'pagbank', nome: 'PagBank', re: /pag\s*bank|pagseguro/i, marca: 'pagbank', bg: '#1BB99A', tx: '#fff' },
  { id: 'ame', nome: 'Ame', re: /\bame\b/i, marca: 'ame', bg: '#EF0F7A', tx: '#fff' },
]
const POR_ID = Object.fromEntries(BANCOS.map(b => [b.id, b]))

/** Banco pelo nome do cartão (o primeiro que bater). */
export const detectarBanco = nome => BANCOS.find(b => b.re.test(nome || '')) || null

/** Banco do cartão: o escolhido no formulário, ou detectado pelo nome. 'nenhum' = sem selo. */
export const bancoDo = c => c.banco === 'nenhum' ? null : POR_ID[c.banco] || detectarBanco(c.nome)

/** Logos que têm fundo próprio (caixa colorida): não viram brancos no cartão escuro. */
export const LOGO_COM_FUNDO = new Set(['itau', 'nomad', 'bb'])

export const BANDEIRAS = { mastercard: 'Mastercard', visa: 'Visa', elo: 'Elo', amex: 'American Express', hipercard: 'Hipercard' }

/** Bandeira escolhida, ou adivinhada pelo nome/banco. 'nenhuma' = não mostra. */
export function bandeiraDo(c) {
  if (c.bandeira === 'nenhuma') return null
  if (BANDEIRAS[c.bandeira]) return c.bandeira
  const n = c.nome || ''
  if (/\belo\b/i.test(n)) return 'elo'
  if (/visa/i.test(n)) return 'visa'
  if (/amex|american/i.test(n)) return 'amex'
  if (/hiper/i.test(n)) return 'hipercard'
  if (/master|black|platinum/i.test(n) || bancoDo(c)?.id === 'nubank') return 'mastercard'
  return null
}

/** O que sobra do nome depois de tirar o banco: "Santander Elite" -> "ELITE". */
export function linhaDo(c) {
  const b = bancoDo(c)
  let t = (c.nome || '').replace(/cart[aã]o/i, '')
  if (b) t = t.replace(b.re, '').replace(new RegExp(b.nome, 'i'), '')
  t = t.replace(/\b(visa|mastercard|master|elo)\b/ig, '').replace(/\s+/g, ' ').trim()
  return t.length && t.length <= 16 ? t.toUpperCase() : ''
}
