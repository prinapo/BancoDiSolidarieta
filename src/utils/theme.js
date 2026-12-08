/**
 * Colori semantici degli eventi.
 *
 * I valori sono token CSS, non colori letterali: cambiando la palette in
 * `src/css/app.scss` cambiano anche i colori degli eventi.
 * Un eventuale `colore` personalizzato (solo per gli eventi "altro") ha la
 * precedenza ed è l'unico colore salvato nei dati.
 */
export const EVENT_TYPE_COLOR = {
  scarico_camion: 'var(--banco-accent)',
  pulizia_banco: 'var(--banco-warning)',
  altro: 'var(--banco-primary)'
}

export function eventTypeColor(tipo) {
  return EVENT_TYPE_COLOR[tipo] || EVENT_TYPE_COLOR.altro
}

export function eventColor(event) {
  const custom = String(event?.colore || '').trim()
  return custom || eventTypeColor(event?.tipo)
}
