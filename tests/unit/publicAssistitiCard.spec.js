// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { Quasar } from 'quasar'
import PublicAssistitiCard from 'src/components/Public/PublicAssistitiCard.vue'

const familyOptions = [
  { label: 'Famiglia Rossi', value: 'FAM-001' },
  { label: 'Famiglia Ferrari', value: 'FAM-006' }
]

const wrappers = []

function mountCard(props = {}) {
  const wrapper = mount(PublicAssistitiCard, {
    props: {
      hasAssignedFamilies: true,
      options: familyOptions,
      modelValue: ['FAM-001'],
      manualCode: '',
      error: '',
      ...props
    },
    global: { plugins: [Quasar] },
    attachTo: document.body
  })
  wrappers.push(wrapper)
  return wrapper
}

afterEach(() => {
  while (wrappers.length) wrappers.pop().unmount()
  document.body.innerHTML = ''
})

describe('PublicAssistitiCard', () => {
  it('mostra titolo Assistiti, lista compatta e checkbox dense senza istruzioni inline', () => {
    const wrapper = mountCard()

    expect(wrapper.get('h2').text()).toBe('Assistiti')
    expect(wrapper.get('[aria-label="Istruzioni sugli assistiti"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('togli la spunta')
    expect(wrapper.findAll('.family-options .q-checkbox')).toHaveLength(2)
    expect(wrapper.findAll('.family-options .q-checkbox--dense')).toHaveLength(2)
    expect(wrapper.find('.assistiti-code').exists()).toBe(false)
  })

  it('emette la selezione delle famiglie', async () => {
    const wrapper = mountCard()
    const secondCheckbox = wrapper.findAll('.family-options .q-checkbox')[1]

    await secondCheckbox.trigger('click')

    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([['FAM-001', 'FAM-006']])
  })

  it('apre il modale istruzioni accessibile e lo chiude con Ho capito', async () => {
    const wrapper = mountCard()
    const infoButton = wrapper.get('[aria-label="Istruzioni sugli assistiti"]')

    expect(document.body.textContent).not.toContain('Come funziona la scelta degli assistiti')
    await infoButton.trigger('click')
    await nextTick()

    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute('aria-labelledby')).toBe('assistiti-instructions-title')
    expect(dialog.textContent).toContain('Come funziona la scelta degli assistiti')
    expect(dialog.textContent).toContain('togli la spunta')
    expect(dialog.textContent).toContain('Se non ne resta nessuna')

    const closeButton = dialog.querySelector('[aria-label="Chiudi istruzioni assistiti"]')
    expect(closeButton).not.toBeNull()

    const confirmButton = [...dialog.querySelectorAll('button')].find((button) =>
      button.textContent.includes('Ho capito')
    )
    expect(confirmButton).toBeDefined()
    confirmButton.click()
    await nextTick()

    expect(document.body.textContent).not.toContain('Come funziona la scelta degli assistiti')
  })

  it('per email non riconosciuta mostra il codice assistito con le istruzioni nel modale', async () => {
    const wrapper = mountCard({
      hasAssignedFamilies: false,
      options: [],
      modelValue: []
    })

    expect(wrapper.find('.family-options').exists()).toBe(false)
    const input = wrapper.find('input')
    expect(input.exists()).toBe(true)
    expect(wrapper.text()).toContain('Codice assistito (opzionale)')

    await wrapper.get('[aria-label="Istruzioni sugli assistiti"]').trigger('click')
    await nextTick()
    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog.textContent).toContain('Se non conosci il codice')
    expect(dialog.textContent).toContain('lascia vuoto')
  })
})
