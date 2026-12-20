import { usePlaying } from './usePlaying'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useSyncExternalStore } from 'react'
import { LIST_IDS } from '@/config/constant'
import { usePlayMusicInfo } from '@/store/player/hook'

export interface Entry {
  id: string
  list: string
  name: string
  singer: string
  song?: LX.Music.MusicInfoOnline
}
export const platforms = [['wy','网易'],['kw','酷我'],['kg','酷狗'],['tx','企鹅'],['mg','咪咕']] as const
export interface Model {
  platform: typeof platforms[number][0]
  recent: Entry[]
  order: string[]
  pinned: string[]
  saved?: Array<import('./Collection').Bookmark>
  hotSearch?: boolean
  grid: boolean
  motion: boolean
  tint: boolean
  album?: boolean
  duration?: boolean
  accent?: number
  updateChannel?: 'stable' | 'preview'
}
const key = '@chengyin/library/v1'
const defaults: Model = { platform:'wy', recent: [], order: [], pinned: [], grid: true, motion: true, tint: true }
let model = defaults
let persisted=defaults
let readable=true
function notifyFailure(){
  void import('@/utils/tools').then(({toast})=>toast('本地数据保存失败，请检查可用空间'))
}
const listeners = new Set<() => void>()
let writes = Promise.resolve()
const ready = AsyncStorage.getItem(key).then(raw => {
  if (!raw) return
  const data = JSON.parse(raw) as Model
  if (![data.recent, data.pinned, data.order].every(Array.isArray))throw Error('偏好记录损坏')
  model = { ...defaults, ...data }
  model.recent=model.recent.filter(item=>item.list!=='default')
  persisted=model
}).catch(() => { readable=false;notifyFailure() }).then(() => { listeners.forEach(notify => notify()) })

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}

export const readLibrary=async()=>{await ready;await writes;if(!readable)throw Error('读取失败');return model}
export const saveLibrary = (fn: (previous: Model) => Partial<Model>) => {
  return ready.then(() => {
    if(!readable)throw Error('读取失败')
    const patch = fn(model)
    if (!(Object.keys(patch) as Array<keyof Model>).some(key => !Object.is(model[key], patch[key]))) return
    model = { ...model, ...patch }
    listeners.forEach(notify => notify())
    const next=model
    const task=writes.then(async()=>{
      try{await AsyncStorage.setItem(key,JSON.stringify(next))}
      catch{await AsyncStorage.setItem(key,JSON.stringify(next))}
      persisted=next
    })
    writes=task.catch(()=>{
      if(model===next){model=persisted;listeners.forEach(notify=>notify())}
    })
    return task
  })
}
export const change=(fn:(previous:Model)=>Partial<Model>)=>{void saveLibrary(fn).catch(notifyFailure)}
export function useLibraryValue<K extends keyof Model>(key: K): Model[K] {
  return useSyncExternalStore(subscribe, () => model[key])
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
