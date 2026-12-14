import * as staffService from 'src/services/staff.service'
import { normalizeLevel } from 'src/utils/roles'
import { validatePassword } from 'src/utils/password'
import {
  VOLUNTEER_STATES,
  buildUserPayload,
  buildVolunteerPayload,
  isValidEmail,
  normalizeAssignments,
  normalizeUsers,
  normalizeVolunteers
} from 'src/utils/staff'

// ---------------------------------------------------------------- volontari

export async function loadVolunteers(search = '') {
  return normalizeVolunteers(await staffService.getVolunteers(search))
}

function validateVolunteer(payload) {
  if (!payload.nome) throw new Error('Il nome del volontario è obbligatorio.')
  if (payload.email && !isValidEmail(payload.email)) {
    throw new Error('Inserisci un indirizzo email valido.')
  }
  if (!VOLUNTEER_STATES.includes(payload.stato)) {
    throw new Error('Seleziona uno stato valido per il volontario.')
  }
}

export async function saveVolunteer(id, form) {
  const payload = buildVolunteerPayload(form)
  validateVolunteer(payload)
  if (id) return staffService.updateVolunteer(id, payload)
  return staffService.createVolunteer(payload)
}

export async function unlinkVolunteerAccount(id) {
  if (!id) throw new Error('Volontario non valido.')
  return staffService.unlinkVolunteerAccount(id)
}

export async function deleteVolunteer(id) {
  if (!id) throw new Error('Volontario non valido.')
  return staffService.deleteVolunteer(id)
}

// ------------------------------------------------------------- assegnazioni

export async function loadAssignments(search = '') {
  return normalizeAssignments(await staffService.getAssignments(search))
}

export async function addAssignment({ volontarioId, assistitoId }) {
  if (!volontarioId) throw new Error('Seleziona il volontario.')
  if (!assistitoId) throw new Error('Seleziona la famiglia.')
  return staffService.createAssignment({
    volontario_id: volontarioId,
    assistito_id: assistitoId
  })
}

export async function removeAssignment(id) {
  if (!id) throw new Error('Assegnazione non valida.')
  await staffService.deleteAssignment(id)
}

// ------------------------------------------------------------------ utenti

export async function loadUsers(search = '') {
  return normalizeUsers(await staffService.getUsers(search))
}

export async function createUser(form) {
  const payload = buildUserPayload(form)
  if (!payload.email || !isValidEmail(payload.email)) {
    throw new Error('Inserisci un indirizzo email valido.')
  }
  if (!payload.password) throw new Error('Inserisci una password temporanea.')
  if (form.level && !normalizeLevel(form.level)) {
    throw new Error('Seleziona un livello valido.')
  }
  return staffService.createUser(payload)
}

export async function resetUserPassword(id, password) {
  if (!id) throw new Error('Utente non valido.')
  const error = validatePassword(password)
  if (error) throw new Error(error)
  return staffService.resetUserPassword(id, password)
}

export async function changeUserLevel(id, level) {
  const normalized = normalizeLevel(level)
  if (!id) throw new Error('Utente non valido.')
  if (!normalized) throw new Error('Seleziona un livello valido.')
  return staffService.updateUserLevel(id, normalized)
}
