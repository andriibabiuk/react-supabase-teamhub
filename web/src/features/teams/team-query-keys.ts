export const teamQueryKeys = {
  mine: (userId: string | undefined) => ['teams', 'me', userId] as const,
}
