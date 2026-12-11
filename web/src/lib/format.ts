const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const dateTimeFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function formatDate(isoDate: string) {
  return dateFormatter.format(new Date(isoDate))
}

export function formatDateTime(isoDate: string) {
  return dateTimeFormatter.format(new Date(isoDate))
}
