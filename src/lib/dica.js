import { dBR, R } from './format'

/** O plano (fatosDica) como mensagem pronta pra colar numa conversa com o Claude. */
export function textoDica(f) {
  const contas = f.contas.map(c => `- ${dBR(c.vence)}${c.atrasada ? ' (atrasada)' : ''}: ${c.nome}, ${R(c.valor)}` + (!c.cartao ? '' : c.fica > 0
    ? `. É cartão: o plano paga ${R(c.pagar)} e ficam ${R(c.fica)}. Juros do rotativo: ${typeof c.juros_rotativo_ao_mes_pct === 'number' ? String(c.juros_rotativo_ao_mes_pct).replace('.', ',') + '% ao mês' : 'não sei'}`
    : '. É cartão: o plano paga inteira'))
  return [
    'Me ajuda a fechar as contas do mês? Trabalho de Uber no Brasil e não entendo termos de banco. Meu app de finanças já calculou o plano abaixo.',
    `Hoje é ${dBR(f.hoje)} e o plano vai até ${dBR(f.ate)}.`,
    [`Dinheiro que tenho hoje: ${R(f.dinheiro_hoje)}`, `Uber por semana (estimativa minha, cai toda segunda): ${R(f.uber_por_semana_estimado)}`,
      `Gastos do dia a dia no mês: ${f.gastos_dia_a_dia_no_mes > 0 ? R(f.gastos_dia_a_dia_no_mes) : 'ainda não informei, me pergunte'}`, `Guardado em metas: ${R(f.guardado_nas_metas)}`].join('\n'),
    f.entradas.length > 0 && 'O que deve entrar:\n' + f.entradas.map(e => `- ${dBR(e.data)}: ${e.tipo}, ${R(e.valor)}`).join('\n'),
    'Contas:\n' + contas.join('\n'),
    [`Falta pra pagar as faturas inteiras: ${R(f.falta_nas_faturas)}`,
      f.falta_ate_nas_contas_fixas > 0 && `Mesmo sem pagar cartão nenhum, faltam ${R(f.falta_ate_nas_contas_fixas)} até ${dBR(f.dia_em_que_falta)}`,
      `Sobra no fim do mês, seguindo o plano: ${R(f.sobra_no_fim)}`].filter(Boolean).join('\n'),
    'Me diga, em português simples e em ordem de data, o que fazer em até 5 passos. Use os valores do plano e não invente taxa nem desconto: se faltar um dado, me diga onde eu encontro. Quando a fatura ficar paga só em parte, me explique o risco dos juros, o pagamento mínimo e o que perguntar ao banco sobre parcelar a fatura. Proteja primeiro a moradia e o que eu uso pra trabalhar.',
  ].filter(Boolean).join('\n\n')
}
