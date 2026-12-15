import { describe, expect, it } from 'vitest'
import {
  EMAIL_TEMPLATES,
  extractPlaceholders,
  readSettingsValues,
  renderEmailTemplate,
  renderTemplateText,
  templateByKey,
  validateTemplatePlaceholders
} from '../../directus/extensions/banco-api/src/mail-templates.js'

describe('impostazioni e template email', () => {
  it('usa i default quando la collezione impostazioni è vuota', () => {
    const { values, templates } = readSettingsValues({})
    expect(values.admin_email).toBe('admin@banco.local')
    expect(values.nome_banco).toBe('Banco di Solidarietà')
    expect(values.ical_titolo).toContain('{{nome_banco}}')
    expect(templates.prenotazione_confermata.subject).toContain('Prenotazione confermata')
    expect(templates.messaggio_evento.body).toBe('')
  })

  it('legge i valori personalizzati dalla mappa chiave/valore', () => {
    const { values, templates } = readSettingsValues({
      admin_email: 'info@example.org',
      giorni_visibilita: '14',
      email_prenotazione_confermata_oggetto: 'Confermato!',
      email_prenotazione_confermata_corpo: 'Ciao {{nome_volontario}}'
    })
    expect(values.admin_email).toBe('info@example.org')
    expect(values.giorni_visibilita).toBe('14')
    expect(templates.prenotazione_confermata).toEqual({
      subject: 'Confermato!',
      body: 'Ciao {{nome_volontario}}'
    })
  })

  it('sostituisce i segnaposto noti e svuota quelli mancanti', () => {
    expect(renderTemplateText('Ciao {{ nome }}!', { nome: 'Mario' })).toBe('Ciao Mario!')
    expect(renderTemplateText('X{{sconosciuto}}Y', {})).toBe('XY')
  })

  it('rende oggetto e corpo del template con fallback ai default', () => {
    const template = templateByKey('prenotazione_annullata')
    const rendered = renderEmailTemplate(
      template,
      { subject: 'Annullata', body: 'Del {{data}}' },
      { data: '15/12/2026' }
    )
    expect(rendered).toEqual({ subject: 'Annullata', body: 'Del 15/12/2026' })
    expect(renderEmailTemplate(template, {}, { data: '15/12/2026' }).body).toContain('15/12/2026')
  })

  it('valida i segnaposto ammessi', () => {
    expect(extractPlaceholders('{{a}} {{ b }}')).toEqual(['a', 'b'])
    expect(validateTemplatePlaceholders('{{nome_banco}}', ['nome_banco'], 'Test')).toBe('')
    expect(validateTemplatePlaceholders('{{altro}}', ['nome_banco'], 'Test')).toContain('{{altro}}')
    expect(EMAIL_TEMPLATES.every((template) => template.key && template.label)).toBe(true)
  })
})
