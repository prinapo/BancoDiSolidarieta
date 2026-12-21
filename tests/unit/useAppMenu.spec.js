// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from 'src/stores/auth'
import { groupMenuItems, useAppMenu } from 'src/composables/useAppMenu'
import { menuItemsFor } from 'src/utils/roles'

function authenticatedAs(level) {
  const auth = useAuthStore()
  auth.token = 'access-token'
  auth.level = level
  return auth
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('useAppMenu', () => {
  it('non mostra il menu senza sessione', () => {
    const { showMenu, menuGroups, drawer } = useAppMenu()

    expect(showMenu.value).toBe(false)
    expect(menuGroups.value).toEqual([])
    expect(drawer.value).toBe(false)
  })

  it('non mostra il menu al volontario', () => {
    authenticatedAs('volontario')
    const { showMenu, menuGroups } = useAppMenu()

    expect(showMenu.value).toBe(false)
    expect(menuGroups.value).toEqual([])
  })

  it('mostra al manager i gruppi del proprio livello', () => {
    authenticatedAs('manager')
    const { showMenu, menuGroups } = useAppMenu()

    expect(showMenu.value).toBe(true)
    expect(menuGroups.value.map((group) => group.label)).toEqual(['Operatività', 'Sicurezza'])
    const labels = menuGroups.value.flatMap((group) =>
      group.items.map((item) => item.label)
    )
    expect(labels).toEqual(menuItemsFor('manager').map((item) => item.label))
    expect(labels).not.toContain('Dashboard')
  })

  it('mostra all’admin tutti i gruppi con le stesse voci di MainLayout', () => {
    authenticatedAs('admin')
    const { showMenu, menuGroups } = useAppMenu()

    expect(showMenu.value).toBe(true)
    expect(menuGroups.value.map((group) => group.label)).toEqual([
      'Operatività',
      'Amministrazione',
      'Sicurezza'
    ])
    const labels = menuGroups.value.flatMap((group) =>
      group.items.map((item) => item.label)
    )
    expect(labels).toContain('Dashboard')
    expect(labels).toContain('Volontari')
    expect(labels).toContain('Utenti')
    expect(labels).toContain('Assegnazioni')
    expect(labels).toContain('Sicurezza')
  })

  it('apre e chiude il drawer con toggleDrawer', () => {
    authenticatedAs('manager')
    const { drawer, toggleDrawer } = useAppMenu()

    toggleDrawer()
    expect(drawer.value).toBe(true)
    toggleDrawer()
    expect(drawer.value).toBe(false)
  })
})

describe('groupMenuItems', () => {
  it('accorpa le voci consecutive dello stesso gruppo e mantiene i separatori', () => {
    const groups = groupMenuItems([
      { to: '/a', label: 'A', group: 'operativita' },
      { to: '/b', label: 'B', group: 'operativita' },
      { to: '/c', label: 'C', group: 'sicurezza' },
      { to: '/d', label: 'D' }
    ])

    expect(groups).toEqual([
      {
        key: 'operativita',
        label: 'Operatività',
        items: [
          { to: '/a', label: 'A', group: 'operativita' },
          { to: '/b', label: 'B', group: 'operativita' }
        ]
      },
      {
        key: 'sicurezza',
        label: 'Sicurezza',
        items: [{ to: '/c', label: 'C', group: 'sicurezza' }]
      },
      {
        key: 'altro',
        label: '',
        items: [{ to: '/d', label: 'D' }]
      }
    ])
  })
})
