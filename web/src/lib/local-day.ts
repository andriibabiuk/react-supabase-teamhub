const MS_PER_MINUTE = 60_000

function toIsoWithLocalOffset(date: Date) {
  const offsetMinutes = -Math.round(date.getTimezoneOffset())
  const localTime = new Date(date.getTime() + offsetMinutes * MS_PER_MINUTE).toISOString().slice(0, -1)
  const sign = offsetMinutes < 0 ? '-' : '+'
  const hours = String(Math.floor(Math.abs(offsetMinutes) / 60)).padStart(2, '0')
  const minutes = String(Math.abs(offsetMinutes) % 60).padStart(2, '0')
  return `${localTime}${sign}${hours}:${minutes}`
}

export function toLocalDayStart(dateOnly: string) {
  return toIsoWithLocalOffset(new Date(`${dateOnly}T00:00:00`))
}

export function toLocalDayEnd(dateOnly: string) {
  const nextMidnight = new Date(`${dateOnly}T00:00:00`)
  nextMidnight.setHours(24, 0, 0, 0)
  const lastMillisecond = new Date(nextMidnight.getTime() - 1)
  return toIsoWithLocalOffset(lastMillisecond).replace('.999', '.999999')
}
