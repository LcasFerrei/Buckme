import QuickMenu from './QuickMenu'
import { EntradaForm, GastoForm } from './Lancamentos'
import { AntecipacaoForm, ContaForm, EmprestimoForm, FuturaForm, SerieForm } from './ContasForms'
import { CartaoForm, CompraForm } from './CartaoForms'
import { DividirForm } from './Divisao'
import PagarFatura from './PagarFatura'
import DicaContas from './DicaContas'
import ParcelasEmp from './ParcelasEmp'
import UberForm from './UberForm'
import { IdeiaForm, ProjetoForm } from './MetasForms'
import { KmForm, MotoItemForm } from './MotoForms'
import { EventoForm } from './AgendaForms'
import CarteiraForm from './CarteiraForm'

/** Todos os painéis que o botão "+" e os atalhos podem abrir. */
export const FORMS = {
  menu: { title: 'O que você quer lançar?', C: QuickMenu },
  entrada: { title: p => (p.x ? 'Editar entrada' : 'Nova entrada'), C: EntradaForm },
  gasto: { title: p => (p.x ? 'Editar gasto' : 'Novo gasto'), C: GastoForm },
  conta: { title: p => (p.data ? 'Novo pagamento' : 'Nova conta'), C: ContaForm },
  futura: { title: p => (p.c ? 'Editar conta' : 'Conta futura'), C: FuturaForm },
  serie: { title: 'Editar série', C: SerieForm },
  emprestimo: { title: p => (p.e ? 'Editar empréstimo' : 'Novo empréstimo'), C: EmprestimoForm },
  parcelas: { title: 'Parcelas', C: ParcelasEmp },
  antecipar: { title: p => (p.ps ? 'Avisar pagamento' : 'Paguei adiantado'), C: AntecipacaoForm },
  cartao: { title: p => (p.c ? 'Editar cartão' : 'Novo cartão'), C: CartaoForm },
  compra: { title: p => (p.x ? 'Editar compra' : 'Compra no cartão'), C: CompraForm },
  pagarFatura: { title: 'Pagar fatura', C: PagarFatura },
  dica: { title: 'Como fechar as contas', C: DicaContas },
  dividir: { title: 'Dividir com alguém', C: DividirForm },
  uber: { title: 'Semana do Uber', C: UberForm },
  projeto: { title: 'Novo projeto', C: ProjetoForm },
  ideia: { title: 'Nova ideia', C: IdeiaForm },
  km: { title: 'Atualizar km da moto', C: KmForm },
  motoItem: { title: 'Novo item de manutenção', C: MotoItemForm },
  carteira: { title: 'Carteira · dinheiro em espécie', C: CarteiraForm },
  evento: { title: p => (p.ev ? 'Editar evento' : 'Novo evento'), C: EventoForm },
}
