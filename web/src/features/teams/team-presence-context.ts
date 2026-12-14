import { createContext } from 'react'

export const TeamPresenceContext = createContext<ReadonlySet<string> | null>(null)
