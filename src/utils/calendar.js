import { addDaysISO } from 'src/utils/format'

const DAY_NUMBERS = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7 }

export function monthStart(dateString) {
  return `${dateString.slice(0, 7)}-01`
}

export function monthEnd(dateString) {
  const date = new Date(`${monthStart(dateString)}T12:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + 1)
  date.setUTCDate(0)
  return date.toISOString().slice(0, 10)
}

export function weekdayNumber(dateString) {
  const date = new Date(`${dateString}T12:00:00Z`)
  const jsDay = date.getUTCDay()
  return jsDay === 0 ? 7 : jsDay
}

export function openingDates(aperture, from, to) {
  const start = aperture.validFrom
  if (!start) return []
  const startDate = start < from ? from : start
  const endDate = aperture.validTo && aperture.validTo < to ? aperture.validTo : to
  if (startDate > endDate) return []

  const days = (aperture.days || []).map((code) => DAY_NUMBERS[code]).filter(Boolean)
  const interval = Math.max(1, Number(aperture.interval) || 1)
  const anchor = addDaysISO(startDate, -(weekdayNumber(startDate) - 1))
  const dates = []
  let week = anchor
  let guard = 0

  while (week <= endDate && guard < 80) {
    guard += 1
    for (const day of days) {
      const date = addDaysISO(week, day - 1)
      if (date >= startDate && date <= endDate) dates.push(date)
    }
    week = addDaysISO(week, interval * 7)
  }
  return dates
}
