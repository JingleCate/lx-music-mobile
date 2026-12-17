import { useSyncExternalStore } from 'react'
import { playback } from '@/core/player/session'

export const usePlaying = () => useSyncExternalStore(playback.subscribe, playback.isPlaying)
