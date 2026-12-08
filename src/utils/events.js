export const EVENT_TYPE_OPTIONS = [
  { label: 'Scarico camion', value: 'scarico_camion' },
  { label: 'Pulizia banco', value: 'pulizia_banco' },
  { label: 'Altro', value: 'altro' }
]

export const EVENT_TYPE_LABELS = Object.fromEntries(
  EVENT_TYPE_OPTIONS.map((option) => [option.value, option.label])
)

export function eventTypeLabel(tipo) {
  return EVENT_TYPE_LABELS[tipo] || 'Evento'
}

const EXCEPTION_TYPES = {
  cancellata: {
    label: 'Cancellata',
    classes: 'bg-negative-soft text-negative-strong',
    icon: 'event_busy'
  },
  spostata: {
    label: 'Spostata',
    classes: 'bg-warning-soft text-warning-strong',
    icon: 'schedule'
  },
  straordinaria: {
    label: 'Straordinaria',
    classes: 'bg-primary-soft text-primary-strong',
    icon: 'add_event'
  }
}

export function exceptionTypeInfo(tipo) {
  return (
    EXCEPTION_TYPES[tipo] || {
      label: tipo || 'Eccezione',
      classes: 'bg-surface-alt text-muted',
      icon: 'event'
    }
  )
}
