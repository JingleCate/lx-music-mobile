import { usePlaying } from './usePlaying'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'
import { LIST_IDS } from '@/config/constant'
import { usePlayMusicInfo } from '@/store/player/hook'

export interface Entry {
  id: string
  list: string
  name: string
  singer: string
  song?: LX.Music.MusicInfoOnline
}
export interface Model {
  recent: Entry[]
  order: string[]
  pinned: string[]
  grid: boolean
  motion: boolean
  tint: boolean
  album?: boolean
  duration?: boolean
  accent?: number
}
const key = '@chengyin/library/v1'
const defaults: Model = { recent: [], order: [], pinned: [], grid: true, motion: true, tint: true }
let model = defaults
const listeners = new Set<(value: Model) => void>()
let writes = Promise.resolve()
const ready = AsyncStorage.getItem(key).then(raw => {
  if (!raw) return
  const data = JSON.parse(raw) as Model
  if ([data.recent, data.pinned, data.order].every(Array.isArray)) model = { ...defaults, ...data }
}).catch(() => {})

export const change = (fn: (previous: Model) => Partial<Model>) => {
  void ready.then(() => {
    model = { ...model, ...fn(model) }
    listeners.forEach(notify => { notify(model) })
    const value = JSON.stringify(model)
    writes = writes.then(async() => AsyncStorage.setItem(key, value)).catch(() => {})
  })
}
export const useLibrary = () => {
  const [data, setData] = useState(model)
  useEffect(() => {
    listeners.add(setData)
    void ready.then(() => { if (listeners.has(setData)) setData(model) })
    return () => { listeners.delete(setData) }
  }, [])
  return data
}

let last = ''
export const useHistory = () => {
  const playing = usePlaying()
  const { musicInfo: song, listId } = usePlayMusicInfo()
  useEffect(() => {
    if (!playing || !song || !listId || listId === LIST_IDS.DOWNLOAD || 'progress' in song) return
    const item: Entry = { id: song.id, list: listId, name: song.name, singer: song.singer, song: listId === LIST_IDS.TEMP && song.source !== 'local' ? song : undefined }
    const identity = JSON.stringify([listId, song.id])
    if (identity === last) return
    const timer = setTimeout(() => {
      last = identity
      change(data => ({ recent: [item, ...data.recent].slice(0, 100) }))
    }, 2000)
    return () => { clearTimeout(timer) }
  }, [playing, song, listId])
}

export { rank } from './logic'
