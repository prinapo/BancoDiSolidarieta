// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

const quasarMock = vi.hoisted(() => ({
  screen: { lt: { sm: false } }
}))

vi.mock('quasar', () => ({
  useQuasar: () => ({ screen: quasarMock.screen })
}))

import PublicMonthCalendar from 'src/components/Public/PublicMonthCalendar.vue'
import BookingSlotPicker from 'src/components/Public/BookingSlotPicker.vue'
import BookingDayPicker from 'src/components/Public/BookingDayPicker.vue'
import BookingConfirmDialog from 'src/components/Public/BookingConfirmDialog.vue'
import BookingCancelDialog from 'src/components/Public/BookingCancelDialog.vue'

const QIcon = {
  name: 'QIcon',
  props: {
    name: { type: String, default: '' },
    size: { type: [String, Number], default: '' }
  },
  template: '<i class="q-icon" :data-icon="name" aria-hidden="true" />'
}

const QBtn = {
  name: 'QBtn',
  props: {
    label: { type: String, default: '' },
    icon: { type: String, default: '' },
    disable: { type: Boolean, default: false },
    loading: { type: Boolean, default: false }
  },
  emits: ['click'],
  template:
    '<button type="button" class="q-btn" :disabled="disable" @click="$emit(\'click\')">{{ label }}<slot /></button>'
}

const QCard = {
  name: 'QCard',
  template: '<div class="q-card"><slot /></div>'
}

const QLinearProgress = {
  name: 'QLinearProgress',
  template: '<div class="q-linear-progress" role="progressbar" />'
}

const QSkeleton = {
  name: 'QSkeleton',
  template: '<div class="q-skeleton" />'
}

const QBanner = {
  name: 'QBanner',
  template:
    '<div class="q-banner"><slot name="avatar" /><div class="q-banner__content"><slot /></div></div>'
}

const QDialog = {
  name: 'QDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    maximized: { type: Boolean, default: false },
    persistent: { type: Boolean, default: false }
  },
  emits: ['update:modelValue'],
  template:
    '<div v-if="modelValue" class="q-dialog" role="dialog"><slot /></div>'
}

const QSpinnerDots = {
  name: 'QSpinnerDots',
  template: '<span class="q-spinner-dots" />'
}

const stubs = {
  QIcon,
  QBtn,
  QCard,
  QLinearProgress,
  QSkeleton,
  QBanner,
  QDialog,
  QSpinnerDots
}

const slot = (time, { booked = 0, max = 3, available = true } = {}) => ({
  time,
  end: time,
  booked,
  max,
  available
})

describe('PublicMonthCalendar', () => {
  const day = {
    date: '2099-12-08',
    label: 'Martedì 8 dicembre',
    slots: [slot('09:00')],
    events: [{ id: 1, titolo: 'Scarico camion', tipo: 'scarico_camion' }]
  }

  it('seleziona il giorno con icona check e aria-pressed', async () => {
    const wrapper = mount(PublicMonthCalendar, {
      props: {
        modelValue: '2099-12',
        days: [day],
        selectedDate: '2099-12-08'
      },
      global: { stubs }
    })

    const selected = wrapper.find('.public-calendar-day--selected')
    expect(selected.exists()).toBe(true)
    expect(selected.attributes('aria-pressed')).toBe('true')
    expect(selected.attributes('aria-label')).toContain('Scarico camion')
    expect(selected.find('.calendar-day__check').attributes('data-icon')).toBe('check')
    expect(selected.classes()).toContain('public-calendar-day--bookable')

    const unselected = wrapper
      .findAll('.public-calendar-day')
      .find((item) => item.attributes('aria-label')?.includes('9 dicembre'))
    expect(unselected.attributes('aria-pressed')).toBe('false')
    expect(unselected.find('.calendar-day__check').exists()).toBe(false)

    await selected.trigger('click')
    expect(wrapper.emitted('select')[0]).toEqual(['2099-12-08'])
  })

  it('naviga tra i mesi e mostra il caricamento', async () => {
    const wrapper = mount(PublicMonthCalendar, {
      props: {
        modelValue: '2099-12',
        days: [day],
        loading: true
      },
      global: { stubs }
    })

    expect(wrapper.find('.public-calendar-card').attributes('aria-busy')).toBe('true')
    expect(wrapper.find('.q-linear-progress').exists()).toBe(true)

    await wrapper.get('[aria-label="Mese successivo"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')[0]).toEqual(['2100-01'])

    await wrapper.get('[aria-label="Mese precedente"]').trigger('click')
    expect(wrapper.emitted('update:modelValue')[1]).toEqual(['2099-11'])
  })

  it('rende i giorni passati disabilitati e inattivi', () => {
    const wrapper = mount(PublicMonthCalendar, {
      props: {
        modelValue: '2020-01',
        days: []
      },
      global: { stubs }
    })

    const past = wrapper.findAll('.public-calendar-day--past')
    expect(past.length).toBeGreaterThan(0)
    expect(past[0].attributes('disabled')).toBeDefined()
  })
})

describe('BookingSlotPicker', () => {
  const day = {
    date: '2099-12-08',
    label: 'Martedì 8 dicembre',
    slots: [
      slot('09:00'),
      slot('09:03', { booked: 3 }),
      slot('09:06')
    ]
  }

  it('mostra stato libero, pieno e prenotazione corrente con icona', async () => {
    const wrapper = mount(BookingSlotPicker, {
      props: {
        day,
        currentBooking: { date: '2099-12-08', time: '09:06' }
      },
      global: { stubs }
    })

    const buttons = wrapper.findAll('.slot-button')
    const free = buttons.find((button) => button.text().includes('09:00'))
    const full = buttons.find((button) => button.text().includes('09:03'))
    const mine = buttons.find((button) => button.text().includes('09:06'))

    expect(free.attributes('disabled')).toBeUndefined()
    expect(free.attributes('aria-label')).toBe('09:00, disponibile')

    expect(full.attributes('disabled')).toBeDefined()
    expect(full.classes()).toContain('slot-button--full')
    expect(full.attributes('aria-label')).toBe('09:03, non disponibile')

    expect(mine.classes()).toContain('slot-button--mine')
    expect(mine.attributes('aria-pressed')).toBe('true')
    expect(mine.attributes('aria-label')).toMatch(/^09:06, la tua prenotazione/)
    expect(mine.find('.q-icon').attributes('data-icon')).toBe('check_circle')

    await free.trigger('click')
    expect(wrapper.emitted('select')[0][0].time).toBe('09:00')

    await full.trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(1)

    await mine.trigger('click')
    expect(wrapper.emitted('cancel')[0][0].time).toBe('09:06')
  })

  it('mostra lo stato vuoto con titolo e frase', () => {
    const wrapper = mount(BookingSlotPicker, {
      props: { day: { date: '2099-12-08', slots: [] } },
      global: { stubs }
    })

    expect(wrapper.find('.empty-state').attributes('role')).toBe('status')
    expect(wrapper.text()).toContain('Nessun orario in questo giorno')
    expect(wrapper.text()).toContain('Scegli un altro giorno dal calendario.')
  })

  it('mostra gli scheletri durante il caricamento senza slot', () => {
    const wrapper = mount(BookingSlotPicker, {
      props: {
        day: { date: '2099-12-08', slots: [] },
        loading: true
      },
      global: { stubs }
    })

    expect(wrapper.findAll('.q-skeleton').length).toBeGreaterThan(0)
    expect(wrapper.find('.empty-state').exists()).toBe(false)
  })
})

describe('BookingDayPicker', () => {
  const days = [
    { date: '2099-12-08', label: 'Martedì 8 dicembre', slots: [slot('09:00')] },
    { date: '2099-12-09', label: 'Mercoledì 9 dicembre', slots: [] }
  ]

  it('marca il giorno selezionato con check e aria-pressed', async () => {
    const wrapper = mount(BookingDayPicker, {
      props: { days, selectedDate: '2099-12-08' },
      global: { stubs }
    })

    const selected = wrapper.find('.day-btn--selected')
    expect(selected.attributes('aria-pressed')).toBe('true')
    expect(selected.find('.q-icon').attributes('data-icon')).toBe('check_circle')

    const other = wrapper.findAll('.day-btn')[1]
    expect(other.attributes('aria-pressed')).toBe('false')
    await other.trigger('click')
    expect(wrapper.emitted('select')[0][0].date).toBe('2099-12-09')
  })

  it('mostra stato vuoto e permette di aggiornare', async () => {
    const wrapper = mount(BookingDayPicker, {
      global: { stubs }
    })

    expect(wrapper.text()).toContain('Nessun appuntamento disponibile')
    await wrapper.get('[aria-label="Aggiorna gli appuntamenti"]').trigger('click')
    expect(wrapper.emitted('refresh')).toHaveLength(1)
  })
})

describe('dialoghi pubblici', () => {
  it('conferma mostra riepilogo, warning e role alert', async () => {
    quasarMock.screen.lt.sm = false
    const wrapper = mount(BookingConfirmDialog, {
      props: {
        modelValue: true,
        dayLabel: 'Martedì 8 dicembre',
        bookingSlot: { time: '09:00', end: '09:03' },
        assistito: null,
        assistiti: [],
        existingBooking: { id: 'b1', date: '2099-12-08', time: '08:00' },
        error: 'Orario non più disponibile.'
      },
      global: { stubs }
    })

    expect(wrapper.find('h2').text()).toBe('Conferma la prenotazione')
    expect(wrapper.text()).toContain('09:00–09:03')
    expect(wrapper.text()).toContain('Famiglia da associare al ritiro')
    expect(wrapper.text()).not.toMatch(/FAM-\d{3}/)
    expect(wrapper.find('.banco-warning-banner').attributes('role')).toBe('status')
    expect(wrapper.find('.banco-error-banner').attributes('role')).toBe('alert')

    const dialog = wrapper.findComponent(QDialog)
    expect(dialog.props('persistent')).toBe(false)
    expect(dialog.props('maximized')).toBe(false)

    await wrapper
      .findAll('button')
      .find((button) => button.text().trim() === 'Conferma prenotazione')
      .trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)

    await wrapper
      .findAll('button')
      .find((button) => button.text().trim() === 'Indietro')
      .trigger('click')
    expect(wrapper.emitted('update:modelValue').at(-1)).toEqual([false])
  })

  it('su xs il dialogo è full-screen e persistente durante il caricamento', () => {
    quasarMock.screen.lt.sm = true
    const wrapper = mount(BookingConfirmDialog, {
      props: { modelValue: true, loading: true },
      global: { stubs }
    })

    const dialog = wrapper.findComponent(QDialog)
    expect(dialog.props('maximized')).toBe(true)
    expect(dialog.props('persistent')).toBe(true)
    quasarMock.screen.lt.sm = false
  })

  it('annullamento mostra il riepilogo e i ruoli corretti', async () => {
    quasarMock.screen.lt.sm = false
    const wrapper = mount(BookingCancelDialog, {
      props: {
        modelValue: true,
        booking: {
          date: '2099-12-08',
          time: '09:00',
          assistito: { codice: 'FAM-001', nome_referente: 'Famiglia Rossi' }
        },
        error: 'Non è stato possibile annullare.'
      },
      global: { stubs }
    })

    expect(wrapper.find('h2').text()).toBe('Annullare la prenotazione?')
    expect(wrapper.text()).toContain('Famiglia Rossi')
    expect(wrapper.text()).not.toContain('FAM-001')
    expect(wrapper.find('.public-summary-row--danger').exists()).toBe(true)
    expect(wrapper.find('.banco-error-banner').attributes('role')).toBe('alert')

    await wrapper
      .findAll('button')
      .find((button) => button.text().trim() === 'Annulla prenotazione')
      .trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)

    await wrapper
      .findAll('button')
      .find((button) => button.text().trim() === 'Mantieni prenotazione')
      .trigger('click')
    expect(wrapper.emitted('update:modelValue').at(-1)).toEqual([false])
  })
})
