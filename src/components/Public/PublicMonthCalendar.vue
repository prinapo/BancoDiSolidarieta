<template>
  <q-card
    class="banco-card public-calendar-card"
    :aria-busy="loading ? 'true' : 'false'"
    aria-labelledby="calendar-title"
  >
    <div class="calendar-header">
      <h2 id="calendar-title" class="public-section-title">Calendario</h2>
      <q-btn
        flat
        no-caps
        class="calendar-nav-btn text-primary-strong"
        label="Oggi"
        @click="goToday"
      />
    </div>

    <div class="calendar-month-nav">
      <q-btn
        flat
        round
        class="calendar-nav-btn text-primary-strong"
        icon="chevron_left"
        aria-label="Mese precedente"
        @click="moveMonth(-1)"
      />
      <div class="month-label" aria-live="polite">{{ monthLabel }}</div>
      <q-btn
        flat
        round
        class="calendar-nav-btn text-primary-strong"
        icon="chevron_right"
        aria-label="Mese successivo"
        @click="moveMonth(1)"
      />
    </div>

    <q-linear-progress
      v-if="loading"
      indeterminate
      color="primary"
      class="calendar-progress"
      aria-label="Caricamento calendario"
    />

    <div class="calendar-weekdays" aria-hidden="true">
      <div v-for="day in weekdays" :key="day" class="calendar-weekday">{{ day }}</div>
    </div>
    <div class="calendar-grid">
      <button
        v-for="cell in cells"
        :key="cell.date"
        type="button"
        class="public-calendar-day"
        :class="{
          'public-calendar-day--outside': !cell.inMonth,
          'public-calendar-day--past': cell.isPast,
          'public-calendar-day--today': cell.date === today,
          'public-calendar-day--selected': cell.date === selectedDate,
          'public-calendar-day--bookable': cell.bookable
        }"
        :style="cell.date === selectedDate ? undefined : cell.style"
        :disabled="cell.isPast"
        :aria-label="dayAriaLabel(cell)"
        :aria-pressed="cell.date === selectedDate ? 'true' : 'false'"
        :aria-current="cell.date === today ? 'date' : undefined"
        @click="selectCell(cell)"
      >
        <span class="calendar-day__top">
          <span class="calendar-day__number">{{ cell.day }}</span>
          <q-icon
            v-if="cell.date === selectedDate"
            name="check"
            size="16px"
            class="calendar-day__check"
            aria-hidden="true"
          />
        </span>
        <span class="calendar-day__dots" aria-hidden="true">
          <span v-if="cell.slots.length" class="calendar-dot calendar-dot--delivery" />
          <span
            v-for="(event, index) in cell.events.slice(0, 3)"
            :key="`${event.id}-${index}`"
            class="calendar-dot calendar-dot--event"
            :style="{ background: eventColor(event) }"
          />
        </span>
      </button>
    </div>

    <div class="calendar-legend public-meta q-mt-md">
      <span><span class="calendar-dot calendar-dot--delivery" aria-hidden="true" /> Consegne</span>
      <span><span class="calendar-dot calendar-dot--event" aria-hidden="true" /> Eventi</span>
    </div>
  </q-card>
</template>

<script setup>
import { computed } from 'vue'
import { eventColor } from 'src/utils/theme'
import { addDaysISO, formatDateFull } from 'src/utils/format'
import { monthStart, weekdayNumber } from 'src/utils/calendar'

const props = defineProps({
  modelValue: { type: String, default: '' },
  days: { type: Array, default: () => [] },
  selectedDate: { type: String, default: '' },
  loading: { type: Boolean, default: false }
})

const emit = defineEmits(['update:modelValue', 'select'])

const TZ = 'Europe/Rome'
const weekdays = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
const today = new Date().toLocaleDateString('en-CA', { timeZone: TZ })

const cursor = computed(() => {
  const month = props.modelValue || today.slice(0, 7)
  return new Date(`${month}-01T12:00:00Z`)
})

const monthLabel = computed(() => {
  const label = new Intl.DateTimeFormat('it-IT', {
    month: 'long',
    year: 'numeric',
    timeZone: TZ
  }).format(cursor.value)
  return label.charAt(0).toUpperCase() + label.slice(1)
})

const dayMap = computed(() => new Map((props.days || []).map((day) => [day.date, day])))

const cells = computed(() => {
  const first = monthStart(cursor.value.toISOString().slice(0, 10))
  const gridStart = addDaysISO(first, -(weekdayNumber(first) - 1))
  return Array.from({ length: 42 }, (_, index) => {
    const date = addDaysISO(gridStart, index)
    const day = dayMap.value.get(date)
    const slots = day?.slots || []
    const events = day?.events || []
    const isPast = date < today
    const hasAvailableSlot = slots.some((slot) => slot.available)
    const mainEventColor = events[0] ? eventColor(events[0]) : ''
    const primary = !isPast
      ? mainEventColor || (hasAvailableSlot ? 'var(--banco-primary)' : '')
      : ''
    return {
      date,
      day: Number(date.slice(8, 10)),
      inMonth: date.slice(0, 7) === first.slice(0, 7),
      isPast,
      bookable: !isPast && hasAvailableSlot,
      slots,
      events,
      style: primary
        ? { background: `color-mix(in srgb, ${primary} 12%, var(--banco-surface))` }
        : {}
    }
  })
})

function selectCell(cell) {
  if (cell.isPast) return
  emit('select', cell.date)
}

function moveMonth(delta) {
  const date = new Date(cursor.value)
  date.setUTCMonth(date.getUTCMonth() + delta)
  emit('update:modelValue', date.toISOString().slice(0, 7))
}

function goToday() {
  emit('update:modelValue', today.slice(0, 7))
  emit('select', today)
}

function dayAriaLabel(cell) {
  const parts = []
  if (cell.slots.length) parts.push('consegne')
  if (cell.events.length) parts.push(cell.events.map((event) => event.titolo).join(', '))
  return `${formatDateFull(cell.date)}${parts.length ? `: ${parts.join('; ')}` : ''}`
}
</script>

<style scoped>
.public-calendar-card {
  padding: 12px 2px;
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 10px;
}

.calendar-month-nav {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 6px;
  margin-top: 8px;
}

.month-label {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--banco-ink);
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  overflow-wrap: anywhere;
}

.calendar-nav-btn {
  min-width: 44px;
  min-height: 44px;
}

.calendar-progress {
  margin: 8px 10px 0;
  width: auto;
}

.calendar-weekdays,
.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 2px;
}

.calendar-weekdays {
  margin-top: 8px;
}

.calendar-weekday {
  padding-bottom: 4px;
  color: var(--banco-muted);
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
}

.public-calendar-day {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 4px;
  min-width: 0;
  min-height: 52px;
  padding: 5px 3px;
  border: 1px solid var(--banco-border-interactive);
  border-radius: 10px;
  background: var(--banco-surface);
  color: var(--banco-ink);
  font-family: inherit;
  text-align: left;
  position: relative;
  cursor: pointer;
}

.public-calendar-day:not(:disabled):hover {
  border-color: var(--banco-primary);
  box-shadow: var(--banco-shadow-sm);
}

.public-calendar-day:focus-visible {
  outline: 3px solid var(--banco-primary);
  outline-offset: 2px;
}

.public-calendar-day:disabled {
  cursor: not-allowed;
  opacity: 1;
}

.public-calendar-day--outside {
  background: var(--banco-surface-alt);
}

.public-calendar-day--outside .calendar-day__number,
.public-calendar-day--past .calendar-day__number {
  color: var(--banco-muted);
  font-weight: 600;
}

.public-calendar-day--past {
  background: var(--banco-surface-alt);
}

.public-calendar-day--past:hover {
  box-shadow: none;
}

.public-calendar-day--today:not(.public-calendar-day--selected) {
  box-shadow: inset 0 0 0 2px var(--banco-accent);
}

.public-calendar-day--today:not(.public-calendar-day--selected) .calendar-day__number {
  color: var(--banco-accent);
  font-weight: 800;
}

.public-calendar-day--selected {
  border-color: var(--banco-primary);
  background: var(--banco-primary);
  box-shadow: none;
}

.public-calendar-day--selected .calendar-day__number {
  color: var(--banco-on-primary);
  font-weight: 800;
}

.public-calendar-day--selected .calendar-day__check {
  color: var(--banco-on-primary);
}

.public-calendar-day--selected .calendar-dot {
  background: var(--banco-on-primary) !important;
}

.public-calendar-day--selected .calendar-dot--event {
  opacity: 0.75;
}

.calendar-day__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2px;
  min-height: 16px;
}

.calendar-day__number {
  color: var(--banco-ink);
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.calendar-day__check {
  flex: 0 0 auto;
}

.calendar-day__dots {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  min-height: 6px;
}

.calendar-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
}

.calendar-dot--delivery {
  border-radius: 2px;
  background: var(--banco-primary);
}

.calendar-dot--event {
  border-radius: 50%;
  background: var(--banco-accent);
}

.calendar-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding: 0 10px;
}

.calendar-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

@media (min-width: 600px) {
  .public-calendar-card {
    padding: 20px;
  }

  .calendar-header,
  .calendar-legend {
    padding: 0;
  }

  .calendar-month-nav {
    padding: 0;
  }

  .calendar-progress {
    margin-right: 0;
    margin-left: 0;
  }

  .month-label {
    font-size: 1.125rem;
  }

  .calendar-day__number {
    font-size: 1rem;
  }

  .calendar-dot {
    width: 8px;
    height: 8px;
  }
}
</style>
