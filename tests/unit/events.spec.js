import { describe, expect, it } from 'vitest'
import { EVENT_TYPE_OPTIONS, eventTypeLabel, exceptionTypeInfo } from 'src/utils/events'

describe('tipi evento ed eccezione', () => {
  it('espone le opzioni evento condivise', () => {
    expect(EVENT_TYPE_OPTIONS.map((option) => option.value)).toEqual([
      'scarico_camion',
      'pulizia_banco',
      'altro'
    ])
  })

  it('risolve l’etichetta del tipo evento', () => {
    expect(eventTypeLabel('scarico_camion')).toBe('Scarico camion')
    expect(eventTypeLabel('sconosciuto')).toBe('Evento')
  })

  it('risolve le informazioni delle eccezioni', () => {
    expect(exceptionTypeInfo('cancellata').label).toBe('Cancellata')
    expect(exceptionTypeInfo('spostata').icon).toBe('schedule')
    expect(exceptionTypeInfo('sconosciuta').label).toBe('sconosciuta')
  })
})
