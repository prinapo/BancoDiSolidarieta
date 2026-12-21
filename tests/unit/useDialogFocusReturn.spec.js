// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { useDialogFocusReturn } from 'src/composables/useDialogFocusReturn'

const wrappers = []

afterEach(() => {
  while (wrappers.length) wrappers.pop().unmount()
  document.body.innerHTML = ''
})

function mountWithFocusTarget(target) {
  let api
  const wrapper = mount(
    {
      setup() {
        api = useDialogFocusReturn()
        return () =>
          h('div', [
            h(target, { ref: api.triggerRef, class: 'trigger' }, () => 'Apri'),
            h('button', { class: 'other' }, 'Altro')
          ])
      }
    },
    { attachTo: document.body }
  )
  wrappers.push(wrapper)
  return { wrapper, api }
}

describe('useDialogFocusReturn', () => {
  it('riporta il focus all’elemento trigger quando il dialog viene chiuso', async () => {
    const { wrapper, api } = mountWithFocusTarget('button')
    const other = wrapper.get('.other').element
    other.focus()
    expect(document.activeElement).toBe(other)

    await api.restoreFocus()

    expect(document.activeElement).toBe(wrapper.get('.trigger').element)
  })

  it('risolve il componente trigger tramite $el', async () => {
    const ChildButton = {
      render() {
        return h('button', 'Apri')
      }
    }
    const { wrapper, api } = mountWithFocusTarget(ChildButton)
    const other = wrapper.get('.other').element
    other.focus()

    await api.restoreFocus()

    expect(document.activeElement).toBe(wrapper.get('.trigger').element)
  })
})
