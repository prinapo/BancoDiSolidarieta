import { describe, expect, it } from 'vitest'
import {
  DELIVERY_DURATION_MINUTES,
  buildIcs,
  deliveryStartEnd,
  escapeIcsText,
  eventStartEnd,
  formatUtcStamp,
  icsAttachment,
  toUtcDate
} from '../../directus/extensions/banco-api/src/ical.js'

describe('conversione orari Europe/Rome', () => {
  it('converte ora solare e ora legale in UTC', () => {
    expect(formatUtcStamp(toUtcDate('2026-12-15', '09:00'))).toBe('20261215T080000Z')
    expect(formatUtcStamp(toUtcDate('2026-07-15', '09:00'))).toBe('20260715T070000Z')
  })

  it('restituisce null con dati non validi', () => {
    expect(toUtcDate('non-data', '09:00')).toBeNull()
    expect(toUtcDate('2026-12-15', '99:99')).toBeNull()
  })
})

describe('durate degli inviti', () => {
  it('la consegna dura sempre 10 minuti', () => {
    const range = deliveryStartEnd({ data: '2026-12-15', ora_inizio: '09:00', ora_fine: '09:03' })
    expect(DELIVERY_DURATION_MINUTES).toBe(10)
    expect((range.end - range.start) / 60000).toBe(10)
  })

  it('gli eventi usano la durata completa e un fallback di 60 minuti', () => {
    const full = eventStartEnd({ data: '2026-12-15', ora_inizio: '08:00', ora_fine: '10:30' })
    expect((full.end - full.start) / 60000).toBe(150)
    const fallback = eventStartEnd({ data: '2026-12-15', ora_inizio: '08:00', ora_fine: null })
    expect((fallback.end - fallback.start) / 60000).toBe(60)
  })
})

describe('generazione iCalendar', () => {
  const base = {
    uid: 'prenotazione-123@example.org',
    start: toUtcDate('2026-12-15', '09:00'),
    end: new Date(toUtcDate('2026-12-15', '09:00').getTime() + 10 * 60000),
    summary: 'Ritiro pacco — Banco di Solidarietà',
    description: 'Ritiro per Famiglia Rossi',
    location: 'Via Roma 1, Bologna',
    organizerEmail: 'info@example.org',
    organizerName: 'Banco di Solidarietà',
    attendeeEmail: 'mario@example.org',
    attendeeName: 'Mario Rossi',
    now: new Date('2026-12-14T10:00:00Z')
  }

  it('crea un VCALENDAR PUBLISH valido', () => {
    const ics = buildIcs(base)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('METHOD:PUBLISH')
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('UID:prenotazione-123@example.org')
    expect(ics).toContain('DTSTART:20261215T080000Z')
    expect(ics).toContain('DTEND:20261215T081000Z')
    expect(ics).toContain('STATUS:CONFIRMED')
    expect(ics).toContain('END:VCALENDAR')
  })

  it('crea una cancellazione con lo stesso UID', () => {
    const ics = buildIcs({ ...base, method: 'CANCEL', status: 'CANCELLED', sequence: 1 })
    expect(ics).toContain('METHOD:CANCEL')
    expect(ics).toContain('STATUS:CANCELLED')
    expect(ics).toContain('SEQUENCE:1')
    expect(ics).toContain('UID:prenotazione-123@example.org')
  })

  it('esegue escape e line folding', () => {
    expect(escapeIcsText('a;b,c\nd\\e')).toBe('a\\;b\\,c\\nd\\\\e')
    const ics = buildIcs({ ...base, description: 'x'.repeat(200) })
    expect(ics).toMatch(/\r\n /)
  })

  it('prepara l’allegato text/calendar con il metodo giusto', () => {
    const attachment = icsAttachment(buildIcs(base), { method: 'CANCEL', filename: 'annullamento.ics' })
    expect(attachment.filename).toBe('annullamento.ics')
    expect(attachment.contentType).toBe('text/calendar; charset=utf-8; method=CANCEL')
  })
})
