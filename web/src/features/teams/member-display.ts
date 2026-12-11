const UNNAMED_MEMBER_LABEL = 'Unnamed user'
const UNKNOWN_INITIALS = '?'

export function getMemberDisplayName(fullName: string | null) {
  return fullName?.trim() || UNNAMED_MEMBER_LABEL
}

export function getMemberInitials(fullName: string | null) {
  const nameParts = fullName?.trim().split(/\s+/).filter(Boolean) ?? []
  if (nameParts.length === 0) return UNKNOWN_INITIALS
  const firstInitial = nameParts[0].charAt(0)
  const lastInitial = nameParts.length > 1 ? nameParts[nameParts.length - 1].charAt(0) : ''
  return `${firstInitial}${lastInitial}`.toUpperCase()
}
