import { uid } from './format'

export const KEY = 'buckme_v1'

export function estadoInicial() {
  return {
    config: { salario: 0, diaSalario: 5 },
    entradas: [], gastos: [], contas: [], emprestimos: [], uber: [], movs: [], cartoes: [], compras: [], agenda: [], carteira: [],
    caixinhas: [
      { id: 'caixa', nome: 'Contas do mês', tipo: 'caixa', pct: 40 },
      { id: 'moto', nome: 'Manutenção da moto', tipo: 'moto', pct: 15 },
      { id: 'chile', nome: 'Viagem pro Chile', tipo: 'projeto', pct: 30, meta: 8000, data: '', ideias: [] },
      { id: 'reserva', nome: 'Reserva de emergência', tipo: 'projeto', pct: 15, meta: 0, data: '', ideias: [] },
    ],
    moto: {
      km: 0, itens: [
        { id: uid(), nome: 'Troca de óleo', intervalo: 2000, ultimo: 0, custo: 60 },
        { id: uid(), nome: 'Pastilha de freio', intervalo: 8000, ultimo: 0, custo: 60 },
        { id: uid(), nome: 'Revisão geral', intervalo: 6000, ultimo: 0, custo: 150 },
        { id: uid(), nome: 'Pneu traseiro', intervalo: 12000, ultimo: 0, custo: 250 },
        { id: uid(), nome: 'Pneu dianteiro', intervalo: 18000, ultimo: 0, custo: 200 },
        { id: uid(), nome: 'Kit relação', intervalo: 15000, ultimo: 0, custo: 300 },
      ],
    },
  }
}

/** Garante que dados antigos (ou de backup) tenham todos os campos atuais. */
export function migrar(S) {
  if (!S || !S.entradas) return estadoInicial()
  S.cartoes ??= []; S.compras ??= []; S.agenda ??= []; S.tiposAgenda ??= []; S.carteira ??= []
  S.caixinhas.forEach(c => { c.nome = c.nome.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F]/gu, '').trim() })
  // semanas do Uber antigas: combustível/outros gastos passam a aparecer como gasto no extrato
  S.uber.forEach(w => { if (!w.gv) { lancarGastosUber(S, w); w.gv = 1 } })
  return S
}

export function load() {
  try { return migrar(JSON.parse(localStorage.getItem(KEY))) } catch { return estadoInicial() }
}

/**
 * Gastos da semana do Uber (combustível e outros) viram gastos no extrato.
 * Como o lucro já veio descontado deles, entra junto o dinheiro do Uber que pagou esses gastos
 * — assim o saldo do mês não desconta duas vezes.
 */
export function lancarGastosUber(S, w) {
  const tot = (w.comb || 0) + (w.outros || 0)
  if (!tot) return
  const base = { data: w.data, uberId: w.id }
  if (w.comb) S.gastos.push({ id: uid(), desc: 'Combustível (Uber)', valor: w.comb, cat: 'Moto', ...base })
  if (w.outros) S.gastos.push({ id: uid(), desc: 'Outros gastos (Uber)', valor: w.outros, cat: 'Outros', ...base })
  S.entradas.push({ id: uid(), tipo: 'uber', desc: 'Uber (cobre os gastos da semana)', valor: tot, ...base })
}
