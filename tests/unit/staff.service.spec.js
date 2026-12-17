import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('src/services/api', () => ({
  default: {
    get: vi.fn(() => Promise.resolve({ data: { data: [] } })),
    post: vi.fn(() => Promise.resolve({ data: {} })),
    patch: vi.fn(() => Promise.resolve({ data: {} })),
    delete: vi.fn(() => Promise.resolve({ data: {} }))
  }
}))

import api from 'src/services/api'
import {
  associateBookingFamily,
  createApertura,
  createAssistito,
  createEccezione,
  deleteAssistito,
  deleteEccezione,
  deleteVolunteer,
  getAssistitoHistory,
  getMe,
  getSettings,
  getVolunteers,
  saveSettings,
  sendTestEmail,
  unlinkVolunteerAccount,
  updateApertura,
  updateEccezione
} from 'src/services/staff.service'

describe('staff.service endpoint staff', () => {
  beforeEach(() => {
    api.get.mockClear()
    api.post.mockClear()
    api.patch.mockClear()
    api.delete.mockClear()
  })

  it('legge il livello dell’utente da /staff/me', async () => {
    await getMe()
    expect(api.get).toHaveBeenCalledWith('/banco-api/staff/me', undefined)
  })

  it('chiede lo storico dell’assistito all’endpoint dedicato', async () => {
    await getAssistitoHistory('assistito-1')
    expect(api.get).toHaveBeenCalledWith(
      '/banco-api/staff/assistiti/assistito-1/history',
      undefined
    )
  })

  it('passa il termine di ricerca ai volontari', async () => {
    await getVolunteers('Rossi')
    expect(api.get).toHaveBeenCalledWith('/banco-api/staff/volunteers', {
      params: { search: 'Rossi' }
    })
    await getVolunteers('')
    expect(api.get).toHaveBeenLastCalledWith('/banco-api/staff/volunteers', undefined)
  })

  it('scrive aperture ed eccezioni tramite /staff/calendar', async () => {
    await createApertura({ nome: 'Apertura' })
    expect(api.post).toHaveBeenCalledWith('/banco-api/staff/calendar/aperture', {
      nome: 'Apertura'
    })

    await updateApertura('apertura-1', { data_fine: '2026-12-31' })
    expect(api.patch).toHaveBeenCalledWith('/banco-api/staff/calendar/aperture/apertura-1', {
      data_fine: '2026-12-31'
    })

    await createEccezione({ tipo: 'cancellata' })
    expect(api.post).toHaveBeenCalledWith('/banco-api/staff/calendar/exceptions', {
      tipo: 'cancellata'
    })

    await updateEccezione('eccezione-1', { note: 'test' })
    expect(api.patch).toHaveBeenCalledWith('/banco-api/staff/calendar/exceptions/eccezione-1', {
      note: 'test'
    })

    await deleteEccezione('eccezione-1')
    expect(api.delete).toHaveBeenCalledWith('/banco-api/staff/calendar/exceptions/eccezione-1')
  })

  it('crea ed elimina una famiglia', async () => {
    const payload = { codice: '250999', nome_referente: 'Nuova Famiglia' }
    await createAssistito(payload)
    expect(api.post).toHaveBeenCalledWith('/banco-api/staff/assistiti', payload)
    await deleteAssistito('assistito-1')
    expect(api.delete).toHaveBeenCalledWith('/banco-api/staff/assistiti/assistito-1')
  })

  it('associa una o più famiglie a una prenotazione', async () => {
    await associateBookingFamily('booking-1', ['assistito-1', 'assistito-2'])
    expect(api.post).toHaveBeenCalledWith(
      '/banco-api/staff/bookings/booking-1/associate',
      { assistito_ids: ['assistito-1', 'assistito-2'] }
    )
  })

  it('legge e salva le impostazioni e invia l’email di prova', async () => {
    await getSettings()
    expect(api.get).toHaveBeenCalledWith('/banco-api/staff/settings', undefined)

    const payload = { settings: { admin_email: 'info@example.org' }, templates: {} }
    await saveSettings(payload)
    expect(api.patch).toHaveBeenCalledWith('/banco-api/staff/settings', payload)

    await sendTestEmail({ to: 'info@example.org', include_ical: true })
    expect(api.post).toHaveBeenCalledWith('/banco-api/staff/email/test', {
      to: 'info@example.org',
      include_ical: true
    })
  })

  it('scollega l’account e elimina il volontario', async () => {
    await unlinkVolunteerAccount('volontario-1')
    expect(api.post).toHaveBeenCalledWith(
      '/banco-api/staff/volunteers/volontario-1/unlink-account',
      {}
    )

    await deleteVolunteer('volontario-1')
    expect(api.delete).toHaveBeenCalledWith('/banco-api/staff/volunteers/volontario-1')
  })
})
