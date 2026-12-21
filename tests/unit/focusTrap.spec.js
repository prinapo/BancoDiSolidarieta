// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { getFocusableElements, trapTabKey } from 'src/utils/focusTrap'

let root = null

function setup(markup) {
  root = document.createElement('div')
  root.innerHTML = markup
  root.addEventListener('keydown', trapTabKey)
  document.body.appendChild(root)
  return root
}

function pressTab(target, shiftKey = false) {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    cancelable: true
  })
  target.dispatchEvent(event)
  return event
}

afterEach(() => {
  root?.remove()
  root = null
})

describe('focus trap dei dialoghi', () => {
  it('elenca solo i controlli focalizzabili e visibili', () => {
    const container = setup(`
      <div tabindex="-1" id="inner">
        <button id="first">Indietro</button>
        <button id="last">Conferma</button>
        <button id="disabled" disabled>Disabilitato</button>
        <button id="hidden" hidden>Nascosto</button>
        <button id="skip" tabindex="-1">Salta</button>
      </div>
    `)

    const focusables = getFocusableElements(container)
    expect(focusables.map((element) => element.id)).toEqual(['first', 'last'])
  })

  it('da Tab sull\'ultimo controllo rientra dal primo senza passare da body', () => {
    const container = setup('<button id="first">Indietro</button><button id="last">Conferma</button>')
    const first = container.querySelector('#first')
    const last = container.querySelector('#last')

    last.focus()
    const event = pressTab(last)
    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(first)
    expect(document.activeElement.tagName).not.toBe('BODY')
  })

  it('da Shift+Tab sul primo controllo va all\'ultimo', () => {
    const container = setup('<button id="first">Indietro</button><button id="last">Conferma</button>')
    const first = container.querySelector('#first')
    const last = container.querySelector('#last')

    first.focus()
    const event = pressTab(first, true)
    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(last)
  })

  it('se il focus è sul contenitore del dialogo riparte dal primo o dall\'ultimo controllo', () => {
    const container = setup(`
      <div tabindex="-1" id="inner">
        <button id="first">Indietro</button>
        <button id="last">Conferma</button>
      </div>
    `)
    const inner = container.querySelector('#inner')
    const first = container.querySelector('#first')
    const last = container.querySelector('#last')

    inner.focus()
    expect(pressTab(inner).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(first)

    inner.focus()
    expect(pressTab(inner, true).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(last)
  })

  it('non blocca altri tasti né scorciatoie con modificatori', () => {
    const container = setup('<button id="first">Indietro</button><button id="last">Conferma</button>')
    const last = container.querySelector('#last')
    last.focus()

    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    last.dispatchEvent(enter)
    expect(enter.defaultPrevented).toBe(false)

    const ctrlTab = new KeyboardEvent('keydown', {
      key: 'Tab',
      ctrlKey: true,
      bubbles: true,
      cancelable: true
    })
    last.dispatchEvent(ctrlTab)
    expect(ctrlTab.defaultPrevented).toBe(false)
  })
})
