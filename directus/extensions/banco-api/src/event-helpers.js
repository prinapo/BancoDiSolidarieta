import { addMinutes, isValidDate, isValidTime, timeToMinutes } from './time.js';

export function validateEventFields({ titolo, tipo, data, oraInizio, oraFine }) {
  if (!titolo) return 'Il titolo è obbligatorio.';
  if (!['scarico_camion', 'pulizia_banco', 'altro'].includes(tipo)) return 'Tipo evento non valido.';
  if (!isValidDate(data)) return 'Data non valida.';
  if (!isValidTime(oraInizio)) return 'Ora di inizio non valida.';
  if (oraFine && !isValidTime(oraFine)) return 'Ora di fine non valida.';
  if (oraFine && timeToMinutes(oraFine) <= timeToMinutes(oraInizio)) {
    return 'L’ora di fine deve essere successiva all’inizio.';
  }
  return null;
}

export function findEventOverlap(events, { id = null, data, oraInizio, oraFine }) {
  const newEnd = oraFine || addMinutes(oraInizio, 60);
  return events.some((event) => {
    if (event.attivo === false || (id && event.id === id) || event.data !== data) return false;
    const existingEnd = event.ora_fine || addMinutes(event.ora_inizio, 60);
    return (
      timeToMinutes(event.ora_inizio) < timeToMinutes(newEnd) &&
      timeToMinutes(oraInizio) < timeToMinutes(existingEnd)
    );
  });
}

export function eventColorFor(tipo, colore) {
  return tipo === 'altro' && /^#[0-9a-f]{6}$/i.test(colore) ? colore : '';
}
