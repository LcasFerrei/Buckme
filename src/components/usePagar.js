import { useStore } from '../store'
import { useDialog } from './Dialog'
import { useSheet } from './Sheet'
import { restosDaFatura, togglePago } from '../lib/calc'

/** pagar(k, id, m): marca/desmarca como pago. Fatura em aberto abre o painel que pergunta como foi paga. */
export function usePagar() {
  const { S, update } = useStore()
  const { open } = useSheet()
  const dlg = useDialog()
  return async (k, id, m) => {
    if (k === 'f') {
      if (S.cartoes.find(c => c.id === id).pagos[m] == null) return open('pagarFatura', { cartaoId: id, m })
      if (restosDaFatura(S, id, m).length && !await dlg.confirmar({ titulo: 'Desfazer o pagamento?', texto: 'O saldo e as parcelas que foram pras próximas faturas por causa dele também saem.', ok: 'Desfazer', icone: 'alert' })) return
    }
    update(s => togglePago(s, k, id, m))
  }
}
