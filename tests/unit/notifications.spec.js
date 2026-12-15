import { describe, expect, it } from 'vitest'
import {
  bookingUid,
  buildBookingIcsAttachment,
  buildEventIcsAttachment,
  eventUid,
  renderNotification
} from '../../directus/extensions/banco-api/src/notifications.js'

const settings = {
  bankName: 'Banco di Solidarietà',
  adminEmail: 'admin@example.org',
  pickupLocation: 'Via Roma 1, Bologna',
  icalTitle: 'Ritiro pacco — {{nome_banco}}',
  icalDescription: 'Ritiro per {{famiglie}}',
  emailTemplates: {
    prenotazione_confermata: {
      subject: 'Conferma — {{nome_banco}}',
      body: 'Ciao {{nome_volontario}}, per {{famiglie}} il {{data}} alle {{ora}}.'
    }
  }
}

describe('notifiche con invito calendario', () => {
  it('rende oggetto e corpo dal template configurato', () => {
    const rendered = renderNotification(settings, 'prenotazione_confermata', {
      nome_banco: 'Banco di Solidarietà',
      nome_volontario: 'Mario Rossi',
      famiglie: 'Famiglia Rossi',
      data: 'martedì 15 dicembre',
      ora: '09:00'
    })
    expect(rendered.subject).toBe('Conferma — Banco di Solidarietà')
    expect(rendered.body).toBe(
      'Ciao Mario Rossi, per Famiglia Rossi il martedì 15 dicembre alle 09:00.'
    )
  })

  it('allega l’invito della consegna da 10 minuti e la cancellazione con lo stesso UID', () => {
    const booking = {
      id: 'booking-1',
      data: '2026-12-15',
      ora_inizio: '09:00',
      ora_fine: '09:03',
      famiglie: ['a1'],
      email_inserita: 'mario@example.org'
    }
    const volunteer = { nome: 'Mario', cognome: 'Rossi', email: 'mario@example.org' }
    const invite = buildBookingIcsAttachment({
      booking,
      settings,
      families: 'Famiglia Rossi',
      volunteer,
      method: 'PUBLISH'
    })
    expect(invite.filename).toBe('invito.ics')
    expect(invite.content).toContain('DTSTART:20261215T080000Z')
    expect(invite.content).toContain('DTEND:20261215T081000Z')
    expect(invite.content).toContain(`UID:${bookingUid('booking-1')}`)
    expect(invite.content).toContain('SUMMARY:Ritiro pacco — Banco di Solidarietà')
    expect(invite.content).toContain('LOCATION:Via Roma 1\\, Bologna')

    const cancel = buildBookingIcsAttachment({
      booking,
      settings,
      families: 'Famiglia Rossi',
      volunteer,
      method: 'CANCEL'
    })
    expect(cancel.content).toContain('METHOD:CANCEL')
    expect(cancel.content).toContain('STATUS:CANCELLED')
    expect(cancel.content).toContain(`UID:${bookingUid('booking-1')}`)
  })

  it('allega l’evento con la durata completa', () => {
    const event = {
      id: 'event-1',
      titolo: 'Scarico camion',
      data: '2026-12-20',
      ora_inizio: '10:00',
      ora_fine: '12:30',
      luogo: 'Sala Test',
      descrizione: 'Evento di prova'
    }
    const attachment = buildEventIcsAttachment({
      event,
      settings,
      attendeeEmail: 'qa@example.org',
      attendeeName: 'QA Evento'
    })
    expect(attachment.filename).toBe('invito-evento.ics')
    expect(attachment.content).toContain(`UID:${eventUid('event-1')}`)
    expect(attachment.content).toContain('DTSTART:20261220T090000Z')
    expect(attachment.content).toContain('DTEND:20261220T113000Z')
    expect(attachment.content).toContain('SUMMARY:Scarico camion')
  })
})
