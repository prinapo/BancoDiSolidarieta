<template>
  <q-card class="banco-card month-calendar q-pa-md q-mb-md">
    <div class="row items-center justify-between q-mb-md">
      <div>
        <h2 class="text-subtitle1 text-primary text-weight-bold q-my-none">
          Calendario del mese
        </h2>
        <div class="text-caption text-muted q-mt-xs">
          Aperture, eventi e chiusure del banco. Tieni premuto un giorno per modificarlo.
        </div>
      </div>
      <div class="row items-center q-gutter-xs">
        <q-btn flat dense round icon="chevron_left" aria-label="Mese precedente" @click="moveMonth(-1)" />
        <div class="month-label text-weight-medium">{{ monthLabel }}</div>
        <q-btn flat dense round icon="chevron_right" aria-label="Mese successivo" @click="moveMonth(1)" />
        <q-btn flat dense no-caps color="primary" label="Oggi" @click="goToday" />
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
        class="calendar-day"
        :class="{
          'calendar-day--outside': !cell.inMonth,
          'calendar-day--today': cell.date === today,
          'calendar-day--selected': cell.date === selectedDate,
          'calendar-day--empty': !cell.activities.length
        }"
        :style="cell.style"
        :aria-label="dayAriaLabel(cell)"
        @click="onDayClick(cell.date)"
        @pointerdown="onPointerDown(cell.date, $event)"
        @pointermove="onPointerMove($event)"
        @pointerup="onPointerUp"
        @pointercancel="cancelLongPress"
        @pointerleave="cancelLongPress"
        @contextmenu.prevent="openEditor(cell.date)"
        @keydown.enter.prevent.stop="openEditor(cell.date)"
        @keydown.space.prevent.stop="openEditor(cell.date)"
      >
        <span class="calendar-day__number">{{ cell.day }}</span>
        <span
          class="calendar-day__edit"
          aria-hidden="true"
          @pointerdown.stop
          @click.stop="openEditor(cell.date)"
        >
          <q-icon name="edit" size="11px" />
        </span>
        <span v-if="cell.activities.length" class="calendar-day__dots" aria-hidden="true">
          <span
            v-for="(activity, index) in cell.activities.slice(0, 4)"
            :key="`${activity.label}-${index}`"
            class="calendar-dot"
            :style="{ background: activity.color }"
          />
        </span>
      </button>
    </div>

    <div v-if="selectedActivities.length" class="selected-day q-mt-md">
      <div class="text-caption text-muted q-mb-xs">Giorno selezionato · {{ formatDateFull(selectedDate) }}</div>
      <div class="row q-gutter-xs">
        <span
          v-for="(activity, index) in selectedActivities"
          :key="`${activity.label}-${index}`"
          class="activity-pill"
          :style="{ borderColor: activity.color, background: softColor(activity.color) }"
        >
          <span class="activity-dot" :style="{ background: activity.color }" />
          {{ activity.label }}
        </span>
      </div>
    </div>
  </q-card>
</template>

<script setup>
import { computed, onBeforeUnmount } from 'vue'
import { eventColor } from 'src/utils/theme'
import { addDaysISO, formatDateFull } from 'src/utils/format'
import { monthStart, monthEnd, weekdayNumber, openingDates } from 'src/utils/calendar'

const props = defineProps({
  modelValue: { type: String, default: '' },
  apertures: { type: Array, default: () => [] },
  events: { type: Array, default: () => [] },
  exceptions: { type: Array, default: () => [] },
  selectedDate: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'select', 'edit'])

const TZ = 'Europe/Rome'
const weekdays = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom']
const OPENING_COLOR = 'var(--banco-primary)'
const CLOSED_COLOR = 'var(--banco-negative)'
const MOVED_COLOR = 'var(--banco-warning)'

const today = new Date().toLocaleDateString('en-CA', { timeZone: TZ })
const cursor = computed(() => {
  const base = props.modelValue || today.slice(0, 7)
  return new Date(`${base}-01T12:00:00Z`)
})
const monthLabel = computed(() => {
  const label = new Intl.DateTimeFormat('it-IT', {
    month: 'long',
    year: 'numeric',
    timeZone: TZ
  }).format(cursor.value)
  return label.charAt(0).toUpperCase() + label.slice(1)
})

function exceptionDates() {
  const map = new Map()
  for (const exception of props.exceptions || []) {
    const date = exception.occurrenceDate || exception.data_originale
    if (!date) continue
    if (!map.has(date)) map.set(date, [])
    map.get(date).push(exception)
  }
  return map
}

const activityMap = computed(() => {
  const from = monthStart(new Date(cursor.value).toISOString().slice(0, 10))
  const to = monthEnd(from)
  const map = new Map()
  const push = (date, activity) => {
    if (!date || date < from || date > to) return
    if (!map.has(date)) map.set(date, [])
    map.get(date).push(activity)
  }

  for (const aperture of props.apertures || []) {
    for (const date of openingDates(aperture, from, to)) {
      push(date, { label: aperture.nome || 'Apertura', color: OPENING_COLOR, type: 'opening' })
    }
  }

  for (const [date, list] of exceptionDates()) {
    for (const exception of list) {
      if (exception.tipo === 'cancellata') {
        push(date, { label: 'Chiuso', color: CLOSED_COLOR, type: 'closed' })
      } else if (exception.tipo === 'straordinaria') {
        push(date, { label: 'Apertura straordinaria', color: OPENING_COLOR, type: 'opening' })
      } else if (exception.tipo === 'spostata') {
        push(date, { label: 'Apertura spostata', color: MOVED_COLOR, type: 'moved' })
      }
    }
  }

  for (const event of props.events || []) {
    push(event.data, {
      label: event.titolo || 'Evento',
      color: eventColor(event),
      type: 'event'
    })
  }

  return map
})

function buildCells() {
  const first = monthStart(new Date(cursor.value).toISOString().slice(0, 10))
  const firstWeekday = weekdayNumber(first)
  const gridStart = addDaysISO(first, -(firstWeekday - 1))
  const cells = []
  for (let index = 0; index < 42; index += 1) {
    const date = addDaysISO(gridStart, index)
    const activities = activityMap.value.get(date) || []
    const primary =
      activities.find((activity) => activity.type === 'closed')?.color ||
      activities.find((activity) => activity.type === 'event')?.color ||
      activities[0]?.color
    cells.push({
      date,
      day: Number(date.slice(8, 10)),
      inMonth: date.slice(0, 7) === first.slice(0, 7),
      activities,
      style: primary
        ? { '--day-accent': primary, background: `color-mix(in srgb, ${primary} 12%, var(--banco-surface))` }
        : {}
    })
  }
  return cells
}

const cells = computed(buildCells)

const selectedActivities = computed(() => activityMap.value.get(props.selectedDate) || [])

const LONG_PRESS_MS = 500
let pressTimer = null
let pressStart = null
let longPressTriggered = false
let suppressClick = false

function clearPressTimer() {
  if (pressTimer) clearTimeout(pressTimer)
  pressTimer = null
}

function cancelLongPress() {
  clearPressTimer()
  pressStart = null
}

function openEditor(date) {
  suppressClick = true
  emit('edit', date)
  window.setTimeout(() => {
    suppressClick = false
  }, 350)
}

function onPointerDown(date, event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  cancelLongPress()
  pressStart = { x: event.clientX, y: event.clientY }
  longPressTriggered = false
  pressTimer = window.setTimeout(() => {
    longPressTriggered = true
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10)
    openEditor(date)
  }, LONG_PRESS_MS)
}

function onPointerMove(event) {
  if (!pressStart) return
  const moved =
    Math.abs(event.clientX - pressStart.x) > 10 ||
    Math.abs(event.clientY - pressStart.y) > 10
  if (moved) cancelLongPress()
}

function onPointerUp() {
  clearPressTimer()
  pressStart = null
  if (longPressTriggered) {
    longPressTriggered = false
    suppressClick = true
    window.setTimeout(() => {
      suppressClick = false
    }, 350)
  }
}

function onDayClick(date) {
  if (suppressClick) return
  emit('select', date)
}

onBeforeUnmount(() => {
  clearPressTimer()
})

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
  const labels = cell.activities.map((activity) => activity.label).join(', ')
  return `${formatDateFull(cell.date)}${labels ? `: ${labels}` : ''}`
}

function softColor(color) {
  if (color.startsWith('var(')) {
    return 'color-mix(in srgb, var(--banco-primary) 10%, var(--banco-surface))'
  }
  return `color-mix(in srgb, ${color} 12%, var(--banco-surface))`
}
</script>

<style scoped>
.month-calendar {
  overflow: hidden;
}

.month-label {
  min-width: 150px;
  text-align: center;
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

.calendar-day {
  min-height: 64px;
  border: 1px solid var(--banco-border);
  border-radius: 12px;
  background: var(--banco-surface);
  padding: 6px;
  text-align: left;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
  position: relative;
}

.calendar-day:hover {
  transform: translateY(-1px);
  box-shadow: var(--banco-shadow-sm);
}

.calendar-day--outside {
  opacity: 0.4;
}

.calendar-day--empty {
  background: var(--banco-surface);
}

.calendar-day--today {
  outline: 2px solid var(--banco-primary);
  outline-offset: -2px;
}

.calendar-day--selected {
  box-shadow: var(--banco-focus-ring);
}

.calendar-day__number {
  font-size: 12px;
  font-weight: 600;
  color: var(--banco-ink);
}

.calendar-day {
  user-select: none;
  -webkit-touch-callout: none;
}

.calendar-day__edit {
  position: absolute;
  top: 3px;
  right: 3px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--banco-surface);
  color: var(--banco-primary);
  box-shadow: var(--banco-shadow-sm);
  opacity: 0;
  transition: opacity 0.12s ease;
}

.calendar-day:hover .calendar-day__edit,
.calendar-day:focus-visible .calendar-day__edit,
.calendar-day--selected .calendar-day__edit {
  opacity: 1;
}

@media (hover: none) {
  .calendar-day__edit {
    display: none;
  }
}

.calendar-day__dots {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin-top: 8px;
}

.calendar-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.selected-day {
  border-top: 1px solid var(--banco-border);
  padding-top: 10px;
}

.activity-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--banco-border);
  border-radius: 999px;
  padding: 3px 9px;
  font-size: 12px;
  color: var(--banco-ink);
}

.activity-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

@media (max-width: 599px) {
  .calendar-grid {
    gap: 3px;
  }

  .calendar-day {
    min-height: 48px;
    padding: 4px;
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
