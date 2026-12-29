export function formatDate(isoDate: string) {
  return new Date(isoDate).toLocaleString(undefined, { dateStyle: 'medium' })
}

export function formatDateTime(isoDate: string) {
  return new Date(isoDate).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
