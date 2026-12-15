import * as staffService from 'src/services/staff.service'
import { isValidEmail } from 'src/utils/staff'

export async function loadSettings() {
  return staffService.getSettings()
}

export async function saveSettings(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Impostazioni non valide.')
  }
  if (!payload.settings || !payload.templates) {
    throw new Error('Impostazioni incomplete.')
  }
  return staffService.saveSettings(payload)
}

export async function sendTestEmail({ to, includeIcal = false }) {
  const email = String(to || '').trim()
  if (!email || !isValidEmail(email)) {
    throw new Error('Inserisci un indirizzo email valido per il test.')
  }
  return staffService.sendTestEmail({ to: email, include_ical: Boolean(includeIcal) })
}
