import { createContext } from 'react'

// Only the visible route handles Android back and automatic catalog refresh.
export const LibraryFocus = createContext(true)
