// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { mount } from '@vue/test-utils'
import PageHeader from 'src/components/Staff/PageHeader.vue'
import StatCard from 'src/components/Staff/StatCard.vue'
import StatusBadge from 'src/components/Staff/StatusBadge.vue'
import EmptyState from 'src/components/Staff/EmptyState.vue'
import EntityCard from 'src/components/Common/EntityCard.vue'

const QIcon = {
  name: 'QIcon',
  props: {
    name: { type: String, default: '' },
    size: { type: [String, Number], default: '' }
  },
  template: '<i class="q-icon" :data-icon="name" aria-hidden="true" />'
}

const QBadge = {
  name: 'QBadge',
  props: { rounded: { type: Boolean, default: false } },
  template: '<span class="q-badge"><slot /></span>'
}

const QBtn = {
  name: 'QBtn',
  props: {
    label: { type: String, default: '' },
    icon: { type: String, default: '' },
    color: { type: String, default: '' }
  },
  emits: ['click'],
  template:
    '<button type="button" class="q-btn" :data-icon="icon" @click="$emit(\'click\')">{{ label }}</button>'
}

const QCard = {
  name: 'QCard',
  template: '<div class="q-card"><slot /></div>'
}

const QCardSection = {
  name: 'QCardSection',
  template: '<div class="q-card__section"><slot /></div>'
}

const QSkeleton = {
  name: 'QSkeleton',
  template: '<div class="q-skeleton" />'
}

const RouterLinkStub = {
  name: 'RouterLink',
  props: { to: { type: [String, Object], default: '' } },
  template: '<a class="router-link"><slot /></a>'
}

const quasarStubs = {
  QIcon,
  QBadge,
  QBtn,
  QCard,
  QCardSection,
  QSkeleton,
  RouterLink: RouterLinkStub
}

const STATUS_CASES = [
  ['assistito', 'attivo', 'Attivo', 'check_circle'],
  ['assistito', 'sospeso', 'Sospeso', 'pause_circle'],
  ['assistito', 'terminato', 'Terminato', 'block'],
  ['assistito', 'in_valutazione', 'In valutazione', 'hourglass_top'],
  ['assistito', 'riaperto', 'Riaperto', 'replay'],
  ['volontario', 'attivo', 'Attivo', 'check_circle'],
  ['volontario', 'da_verificare', 'Da verificare', 'pending'],
  ['volontario', 'sospeso', 'Sospeso', 'pause_circle'],
  ['booking', 'attiva', 'In attesa', 'schedule'],
  ['booking', 'prenotata', 'In attesa', 'schedule'],
  ['booking', 'confermata', 'Confermata', 'schedule'],
  ['booking', 'consegnato', 'Consegnato', 'check_circle'],
  ['booking', 'consegnata', 'Consegnato', 'check_circle'],
  ['booking', 'ritirata', 'Consegnato', 'check_circle'],
  ['booking', 'ritirato', 'Consegnato', 'check_circle'],
  ['booking', 'non_venuto', 'Non ritira', 'person_off'],
  ['booking', 'non_ritirata', 'Non ritira', 'person_off'],
  ['booking', 'non_ritirato', 'Non ritira', 'person_off'],
  ['booking', 'annullata', 'Annullata', 'event_busy'],
  ['booking', 'annullato', 'Annullato', 'event_busy'],
  ['booking', 'sconosciuto', 'Sconosciuto', 'info_outline'],
  ['booking', '', 'Non indicato', 'info_outline']
]

describe('StatusBadge', () => {
  it.each(STATUS_CASES)(
    'mostra icona e testo per %s/%s',
    (kind, status, label, icon) => {
      const wrapper = mount(StatusBadge, {
        props: { kind, status },
        global: { stubs: quasarStubs }
      })

      const badge = wrapper.find('.status-badge')
      expect(badge.exists()).toBe(true)
      expect(badge.text().trim()).toBe(label)
      expect(badge.text().trim().length).toBeGreaterThan(0)

      const iconEl = wrapper.find('.status-badge__icon')
      expect(iconEl.exists()).toBe(true)
      expect(iconEl.attributes('data-icon')).toBe(icon)
      expect(iconEl.attributes('aria-hidden')).toBe('true')
      expect(wrapper.element.querySelectorAll('svg, i').length).toBe(1)
    }
  )

  it.each(STATUS_CASES)(
    'mantiene le classi semantiche per %s/%s',
    (kind, status) => {
      const wrapper = mount(StatusBadge, {
        props: { kind, status },
        global: { stubs: quasarStubs }
      })
      const classes = wrapper.find('.status-badge').classes()
      expect(classes.some((name) => /^(bg|text)-/.test(name))).toBe(true)
    }
  )
})

describe('StatCard', () => {
  it('mostra etichetta, valore, unità e didascalia', () => {
    const wrapper = mount(StatCard, {
      props: {
        label: 'Prenotazioni oggi',
        value: 12,
        unit: '%',
        caption: 'Ritiri prenotati',
        icon: 'event_available',
        color: 'primary',
        to: '/distribuzione'
      },
      global: { stubs: quasarStubs }
    })

    expect(wrapper.find('.stat-card__label').text()).toBe('Prenotazioni oggi')
    expect(wrapper.find('.stat-card__value').text()).toContain('12')
    expect(wrapper.find('.stat-card__unit').text()).toBe('%')
    expect(wrapper.find('.stat-card__caption').text()).toBe('Ritiri prenotati')
    expect(wrapper.find('[data-icon="event_available"]').exists()).toBe(true)
    expect(wrapper.find('a.router-link').exists()).toBe(true)
  })

  it('mostra un trattino senza unità quando il valore manca', () => {
    const wrapper = mount(StatCard, {
      props: { label: 'Dato', value: null, unit: '%' },
      global: { stubs: quasarStubs }
    })

    expect(wrapper.find('.stat-card__value').text()).toBe('—')
    expect(wrapper.find('.stat-card__unit').exists()).toBe(false)
    expect(wrapper.find('.stat-card-link--static').exists()).toBe(true)
  })

  it('mostra lo scheletro durante il caricamento', () => {
    const wrapper = mount(StatCard, {
      props: { label: 'Dato', value: 5, loading: true },
      global: { stubs: quasarStubs }
    })

    expect(wrapper.find('.q-skeleton').exists()).toBe(true)
    expect(wrapper.find('.stat-card__value').exists()).toBe(false)
  })

  it.each([
    ['primary', ['bg-primary-soft', 'text-primary-strong']],
    ['deep-orange', ['bg-primary-soft', 'text-primary-strong']],
    ['teal', ['bg-accent-soft', 'text-ink']],
    ['indigo', ['bg-accent-soft', 'text-ink']],
    ['blue', ['bg-info-soft', 'text-info-strong']],
    ['positive', ['bg-positive-soft', 'text-positive-strong']],
    ['negative', ['bg-negative-soft', 'text-negative-strong']],
    ['warning', ['bg-warning-soft', 'text-warning-strong']],
    ['grey', ['bg-surface-alt', 'text-muted']],
    ['sconosciuto', ['bg-primary-soft', 'text-primary-strong']]
  ])('usa i token --banco-* per il colore %s', (color, expected) => {
    const wrapper = mount(StatCard, {
      props: { label: 'Dato', value: 1, color },
      global: { stubs: quasarStubs }
    })

    const classes = wrapper.find('.stat-card__icon').classes()
    for (const name of expected) expect(classes).toContain(name)
    expect(
      classes.some((name) => /^(bg|text)-(teal|indigo|blue|deep-orange|primary|positive|negative|warning|grey)(-\d+)?$/.test(name))
    ).toBe(false)
  })

  it('usa numeri tabulari e padding responsive', () => {
    const source = readFileSync('src/components/Staff/StatCard.vue', 'utf8')
    expect(source).toContain('font-variant-numeric: tabular-nums')
    expect(source).toContain('padding: 16px')
    expect(source).toContain('padding: 20px')
  })
})

describe('EmptyState', () => {
  it('mostra icona, titolo e frase', () => {
    const wrapper = mount(EmptyState, {
      props: {
        title: 'Nessun volontario',
        description: 'Aggiungine uno per iniziare.',
        icon: 'volunteer_activism'
      },
      global: { stubs: quasarStubs }
    })

    expect(wrapper.find('.empty-state').attributes('role')).toBe('status')
    const icon = wrapper.find('.empty-state__icon')
    expect(icon.attributes('aria-hidden')).toBe('true')
    expect(icon.find('.q-icon').attributes('data-icon')).toBe('volunteer_activism')
    expect(wrapper.find('.empty-state__title').text()).toBe('Nessun volontario')
    expect(wrapper.find('.empty-state__description').text()).toBe('Aggiungine uno per iniziare.')
    expect(wrapper.find('.q-btn').exists()).toBe(false)
  })

  it('usa titolo e icona predefiniti senza frase o azione', () => {
    const wrapper = mount(EmptyState, { global: { stubs: quasarStubs } })

    expect(wrapper.find('.empty-state__title').text()).toBe('Nessun dato disponibile')
    expect(wrapper.find('.empty-state__description').exists()).toBe(false)
    expect(wrapper.find('.q-icon').attributes('data-icon')).toBe('inbox')
    expect(wrapper.find('.q-btn').exists()).toBe(false)
  })

  it('mostra l’azione facoltativa e emette action', async () => {
    const wrapper = mount(EmptyState, {
      props: {
        title: 'Nessun elemento',
        actionLabel: 'Aggiungi',
        actionIcon: 'add'
      },
      global: { stubs: quasarStubs }
    })

    const action = wrapper.find('.empty-state__action')
    expect(action.exists()).toBe(true)
    expect(action.text()).toBe('Aggiungi')
    expect(action.attributes('data-icon')).toBe('add')
    await action.trigger('click')
    expect(wrapper.emitted('action')).toHaveLength(1)
  })

  it('accetta un’azione personalizzata via slot', () => {
    const wrapper = mount(EmptyState, {
      props: { title: 'Nessun elemento' },
      slots: { default: '<button class="custom-action">Riprova</button>' },
      global: { stubs: quasarStubs }
    })

    expect(wrapper.find('.custom-action').text()).toBe('Riprova')
    expect(wrapper.find('.empty-state__action').exists()).toBe(false)
  })
})

describe('PageHeader', () => {
  it('mostra un unico h1 con titolo e sottotitolo', () => {
    const wrapper = mount(PageHeader, {
      props: { title: 'Volontari', subtitle: 'Anagrafica e contatti.' }
    })

    const headings = wrapper.findAll('h1')
    expect(headings).toHaveLength(1)
    expect(headings[0].text()).toBe('Volontari')
    expect(wrapper.find('.page-header__subtitle').text()).toBe('Anagrafica e contatti.')
    expect(wrapper.find('.page-header__actions').exists()).toBe(false)
  })

  it('non rende il sottotitolo quando è vuoto', () => {
    const wrapper = mount(PageHeader, { props: { title: 'Dashboard' } })

    expect(wrapper.find('.page-header__title').text()).toBe('Dashboard')
    expect(wrapper.find('.page-header__subtitle').exists()).toBe(false)
  })

  it('rende le azioni nello slot dedicato', () => {
    const wrapper = mount(PageHeader, {
      props: { title: 'Assistiti' },
      slots: { actions: '<button class="header-action">Nuova famiglia</button>' }
    })

    expect(wrapper.find('.page-header__actions').exists()).toBe(true)
    expect(wrapper.find('.header-action').text()).toBe('Nuova famiglia')
  })
})

describe('EntityCard', () => {
  it('mostra titolo, sottotitolo, icona e contenuto', () => {
    const wrapper = mount(EntityCard, {
      props: {
        title: 'Famiglia Rossi',
        subtitle: 'Codice 123',
        icon: 'groups'
      },
      slots: { default: '<span class="content">Via Roma</span>' },
      global: { stubs: quasarStubs }
    })

    expect(wrapper.find('.entity-card__title').text()).toBe('Famiglia Rossi')
    expect(wrapper.find('.entity-card__subtitle').text()).toBe('Codice 123')
    expect(wrapper.find('.entity-card__avatar .q-icon').attributes('data-icon')).toBe('groups')
    expect(wrapper.find('.content').text()).toBe('Via Roma')
    expect(wrapper.find('.entity-card').attributes('role')).toBeUndefined()
  })

  it('attiva la card cliccabile con click e tastiera', async () => {
    const wrapper = mount(EntityCard, {
      props: { title: 'Famiglia Rossi', clickable: true },
      slots: { actions: '<button class="inner-action">Apri</button>' },
      global: { stubs: quasarStubs }
    })

    const card = wrapper.find('.entity-card')
    expect(card.attributes('role')).toBe('button')
    expect(card.attributes('tabindex')).toBe('0')

    await card.trigger('click')
    await card.trigger('keydown', { key: 'Enter' })
    await card.trigger('keydown', { key: ' ' })
    expect(wrapper.emitted('activate')).toHaveLength(3)

    await wrapper.find('.inner-action').trigger('click')
    expect(wrapper.emitted('activate')).toHaveLength(3)
  })
})
