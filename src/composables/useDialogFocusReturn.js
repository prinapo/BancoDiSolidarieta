import { nextTick, ref } from 'vue'

function resolveTriggerElement(trigger) {
  if (!trigger) return null
  const element = trigger.$el || trigger
  return element && typeof element.focus === 'function' ? element : null
}

/**
 * Riporta il focus al pulsante che ha aperto un q-dialog quando il dialog
 * viene chiuso con qualsiasi mezzo (X, conferma, Esc, click fuori).
 *
 * QDialog ricorda l'elemento attivo al momento dell'apertura, che su click
 * del mouse può essere il `span.q-focus-helper` interno del q-btn e non il
 * pulsante. Usare il ref del trigger sull'evento `hide` del dialog garantisce
 * che il focus torni sempre al pulsante reale.
 */
export function useDialogFocusReturn() {
  const triggerRef = ref(null)

  async function restoreFocus() {
    await nextTick()
    const element = resolveTriggerElement(triggerRef.value)
    if (element?.isConnected) {
      element.focus({ preventScroll: true })
    }
  }

  return { triggerRef, restoreFocus }
}
