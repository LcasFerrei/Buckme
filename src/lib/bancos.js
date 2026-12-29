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

/**
 * Cores dos cartões de cada banco (aproximadas do cartão físico). Guardadas como "banco:variante" em c.cor.
 * [id, nome, cor inicial, cor final, opções] — opções: dk (texto escuro), tex ('metal' | 'brilho'), tx (cor do texto)
 */
const V = (id, nome, de, ate, o = {}) => ({ id, nome, de, ate, ...o })
export const CORES_BANCO = {
  nubank: [V('roxo', 'Roxo', '#9b2bf0', '#5a0aa3'), V('ultravioleta', 'Ultravioleta', '#3a1060', '#0c0516', { tex: 'metal' }),
    V('croma', 'Croma', '#e2ddd3', '#9d9584', { dk: 1, tex: 'brilho', tx: '#5b1a9e' })],
  santander: [V('vermelho', 'Vermelho (Free/SX)', '#f01a1a', '#9e0000'), V('elite', 'Elite', '#3a3a3c', '#0b0b0c', { tex: 'metal' }),
    V('unique', 'Unique', '#2a2a2e', '#000', { tex: 'metal' }), V('prata', 'Platinum', '#d8dadd', '#8d9196', { dk: 1, tex: 'brilho' })],
  inter: [V('laranja', 'Laranja', '#ff8a1f', '#e05a00'), V('black', 'Black', '#2b2b2b', '#050505', { tex: 'metal' }),
    V('win', 'Win', '#1a1a1a', '#000', { tex: 'metal', tx: '#ff8a1f' }), V('platinum', 'Platinum', '#c9cbcf', '#7d8187', { dk: 1, tex: 'brilho' })],
  nomad: [V('amarelo', 'Amarelo', '#ffd84d', '#f5b800', { dk: 1 }), V('explorer', 'Explorer', '#2a2a2a', '#070707', { tex: 'metal', tx: '#ffd400' })],
  caixa: [V('azul', 'Azul', '#1a73c9', '#003c7a'), V('laranja', 'Laranja', '#f7a440', '#e07b00'), V('infinite', 'Infinite / Black', '#2e3440', '#07090c', { tex: 'metal' })],
  mercadopago: [V('azul', 'Azul', '#2ec5f5', '#0078b8'), V('preto', 'Preto', '#25303b', '#05080b', { tex: 'metal', tx: '#2ec5f5' })],
  amazon: [V('azul', 'Prime', '#2d3e50', '#101a24', { tx: '#ff9900' }), V('preto', 'Preto', '#262626', '#050505', { tex: 'metal' })],
  itau: [V('laranja', 'Laranja (Click)', '#ff8a1f', '#d95800'), V('uniclass', 'Uniclass', '#1d3f8f', '#0a1d4d'),
    V('personnalite', 'Personnalité', '#2b2b2b', '#060606', { tex: 'metal' }), V('platinum', 'Platinum', '#d2d4d8', '#878b91', { dk: 1, tex: 'brilho' })],
  bradesco: [V('vermelho', 'Vermelho', '#e0103a', '#8c0021'), V('prime', 'Prime', '#4a4d55', '#1a1c20', { tex: 'metal' }),
    V('aeternum', 'Aeternum', '#222', '#000', { tex: 'metal' })],
  bb: [V('amarelo', 'Amarelo', '#fcf060', '#f2c200', { dk: 1, tx: '#0038a8' }), V('azul', 'Azul', '#2456c2', '#0b2a6e'),
    V('grafite', 'Elo Grafite', '#55595f', '#22252a', { tex: 'metal' }), V('nanquim', 'Black / Infinite / Nanquim', '#26282c', '#030303', { tex: 'metal' })],
  c6: [V('carbon', 'Carbon', '#2a2a2a', '#050505', { tex: 'metal' }), V('grafite', 'Grafite', '#5a5d63', '#2a2c30', { tex: 'metal' }),
    V('branco', 'Branco', '#f4f4f4', '#c9c9c9', { dk: 1, tex: 'brilho' })],
  picpay: [V('verde', 'Verde', '#21d07a', '#0b8f4d'), V('black', 'Black', '#232323', '#040404', { tex: 'metal', tx: '#21d07a' })],
  btg: [V('azul', 'Azul', '#1d3c78', '#081631'), V('black', 'Black', '#222', '#000', { tex: 'metal' })],
  xp: [V('preto', 'Preto', '#262626', '#030303', { tex: 'metal' }), V('dourado', 'One', '#e9d08a', '#a5822f', { dk: 1, tex: 'brilho' })],
  pan: [V('azul', 'Azul', '#18b7ef', '#0068a8'), V('preto', 'Preto', '#262b33', '#05070a', { tex: 'metal' })],
  will: [V('amarelo', 'Amarelo', '#ffe14d', '#f5c400', { dk: 1 }), V('preto', 'Preto', '#262626', '#050505', { tex: 'metal', tx: '#ffd100' })],
  neon: [V('azul', 'Azul', '#18c3ff', '#0062d6')],
  next: [V('verde', 'Verde', '#25f07c', '#00a64a', { dk: 1 }), V('preto', 'Preto', '#1f1f1f', '#020202', { tex: 'metal', tx: '#25f07c' })],
  magalu: [V('azul', 'Azul', '#1e96ff', '#0050c8')],
  carrefour: [V('azul', 'Azul', '#2f6fd6', '#0d3a8a')],
  porto: [V('azul', 'Azul', '#1f63e0', '#002f87'), V('gold', 'Gold', '#e9d08a', '#a5822f', { dk: 1, tex: 'brilho' }),
    V('platinum', 'Platinum', '#d2d4d8', '#878b91', { dk: 1, tex: 'brilho' }), V('black', 'Black / Infinite', '#252b36', '#03050a', { tex: 'metal' })],
  sicredi: [V('verde', 'Verde', '#4dbb2a', '#1f6e0d'), V('black', 'Black', '#232323', '#030303', { tex: 'metal' })],
  sicoob: [V('verde', 'Verde-água', '#00ae9d', '#003641'), V('black', 'Black', '#1e2a2c', '#030606', { tex: 'metal' })],
  banrisul: [V('azul', 'Azul', '#1d5fbf', '#062e66')],
  original: [V('verde', 'Verde', '#14c46e', '#007a3d'), V('preto', 'Preto', '#232323', '#030303', { tex: 'metal' })],
  pagbank: [V('verde', 'Verde', '#2bd6a6', '#0b8a6a'), V('preto', 'Preto', '#232323', '#030303', { tex: 'metal', tx: '#ffcc00' })],
  ame: [V('rosa', 'Rosa', '#ff3d8f', '#c3005a')],
}

/** Cor de variante de banco ("nubank:croma") ou null. */
export function corDoBanco(chave) {
  if (!chave || !chave.includes(':')) return null
  const [b, v] = chave.split(':')
  return (CORES_BANCO[b] || []).find(x => x.id === v) || null
}
