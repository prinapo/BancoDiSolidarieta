<template>
  <q-card class="banco-card public-calendar-card q-mb-md">
    <div class="row items-center justify-between q-mb-sm">
      <div>
        <h2 class="text-h6 text-primary q-my-none">Calendario</h2>
      </div>
      <div class="row items-center q-gutter-xs calendar-nav">
        <q-btn flat dense round icon="chevron_left" aria-label="Mese precedente" class="calendar-nav-btn" @click="moveMonth(-1)" />
        <div class="month-label text-weight-medium">{{ monthLabel }}</div>
        <q-btn flat dense round icon="chevron_right" aria-label="Mese successivo" class="calendar-nav-btn" @click="moveMonth(1)" />
        <q-btn flat dense no-caps color="primary" label="Oggi" class="calendar-nav-btn" @click="goToday" />
      </div>
    </div>

    <div class="calendar-weekdays">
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
        :style="cell.style"
        :disabled="cell.isPast"
        :aria-label="dayAriaLabel(cell)"
        :aria-pressed="cell.date === selectedDate"
        @click="selectCell(cell)"
      >
        <span class="calendar-day__number">{{ cell.day }}</span>
        <span class="calendar-day__dots" aria-hidden="true">
          <span v-if="cell.slots.length" class="calendar-dot calendar-dot--delivery" />
          <span
            v-for="(event, index) in cell.events.slice(0, 3)"
            :key="`${event.id}-${index}`"
            class="calendar-dot"
            :style="{ background: eventColor(event) }"
          />
        </span>
      </button>
    </div>

    <div class="calendar-legend text-caption text-muted q-mt-md">
      <span><span class="calendar-dot calendar-dot--delivery" /> Consegne</span>
      <span><span class="calendar-dot calendar-dot--event" /> Eventi</span>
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
  selectedDate: { type: String, default: '' }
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
.month-label {
  min-width: 140px;
  text-align: center;
}

.public-calendar-card {
  padding: 16px;
}

.calendar-nav-btn {
  min-width: 44px;
  min-height: 44px;
}

.calendar-nav-btn :deep(.q-btn__content) {
  min-width: 44px;
}

.calendar-weekdays,
.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.calendar-weekday {
  text-align: center;
  font-size: 12px;
  color: var(--banco-muted);
  padding-bottom: 4px;
}

.public-calendar-day {
  min-width: 44px;
  min-height: 58px;
  border: 1px solid var(--banco-border);
  border-radius: 12px;
  background: var(--banco-surface);
  padding: 6px;
  text-align: left;
  position: relative;
}

.public-calendar-day:hover {
  box-shadow: var(--banco-shadow-sm);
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
  cursor: default;
  background: var(--banco-surface-alt);
}

.public-calendar-day--past:hover {
  box-shadow: none;
}

.public-calendar-day--today {
  box-shadow: inset 0 0 0 2px var(--banco-accent);
}

.public-calendar-day--today .calendar-day__number {
  color: var(--banco-accent);
  font-weight: 800;
}

.public-calendar-day--selected {
  background: var(--banco-primary);
  border-color: var(--banco-primary);
  box-shadow: none;
}

.public-calendar-day--selected .calendar-day__number {
  color: var(--banco-on-primary);
  font-weight: 800;
}

.public-calendar-day--selected .calendar-dot--delivery {
  background: var(--banco-on-primary);
}

.public-calendar-day--selected .calendar-dot--event {
  background: var(--banco-on-primary);
  opacity: 0.7;
}

.calendar-day__number {
  font-size: 12px;
  font-weight: 600;
  color: var(--banco-ink);
}

.calendar-day__dots {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 7px;
}

.calendar-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.calendar-dot--delivery {
  background: var(--banco-primary);
  border-radius: 2px;
}

.calendar-dot--event {
  background: var(--banco-accent);
  border-radius: 50%;
}

.calendar-legend {
  display: flex;
  gap: 16px;
}

.calendar-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

@media (max-width: 599px) {
  .public-calendar-card {
    padding: 10px;
  }

  .calendar-weekdays,
  .calendar-grid {
    gap: 2px;
  }

  .public-calendar-day {
    min-height: 48px;
    padding: 4px 2px;
    border-radius: 8px;
  }

  .calendar-day__number {
    font-size: 11px;
  }

  .calendar-dot {
    width: 6px;
    height: 6px;
  }
}
</style>
