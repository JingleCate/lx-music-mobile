import { getListMusics, setTempList } from '@/core/list'
import { playListById } from '@/core/player/player'
import { LIST_IDS } from '@/config/constant'
import { toast } from '@/utils/tools'
import type { Entry } from './library'

export { stop, togglePlay, playNext, playPrev, collectMusic, uncollectMusic } from '@/core/player/player'
export { seekTo } from '@/core/player/seek'

// The search, discovery and history views share one persistent temporary list.
// Serialize writes and skip superseded taps before invoking the player.
let writes = Promise.resolve()
let selection = 0
export function editQueue(run:()=>Promise<void>){
  const token=++selection
  const task=writes.then(async()=>{if(token===selection)await run()})
  writes=task.catch(()=>{})
  return task
}
export async function playSelection(list: string, id: string, batch?: LX.Music.MusicInfoOnline[], complete?:()=>Promise<LX.Music.MusicInfoOnline[]>) {
  const token = ++selection
  try {
    const source=list
    if (batch) {
      const write = writes.then(async() => {
        if (token === selection) await setTempList(list, batch)
      })
      writes = write.catch(() => {})
      await write
      list = LIST_IDS.TEMP
    } else await writes
    if (token !== selection) return
    if (list !== LIST_IDS.DOWNLOAD) {
      const songs = await getListMusics(list)
      if (token !== selection) return
      if (!songs.some(item => item.id === id)) return toast('歌曲已从列表移除')
    }
    const starting=playListById(list,id)
    if(batch && complete && token===selection){
      const initial=batch
      void complete().then(async full=>{
        if(token!==selection || full.length<=initial.length)return
        const ids=new Set(full.map(item=>item.id))
        if(!initial.every(item=>ids.has(item.id)))throw Error('列表内容已变化')
        const task=writes.then(async()=>{
          if(token===selection)await setTempList(source,full)
        })
        writes=task.catch(()=>{})
        await task
      }).catch(()=>{if(token===selection)toast('未能补全队列，已保留已加载歌曲')})
    }
    await starting
  } catch {
    if (token === selection) toast('无法播放，请查看播放诊断')
  }
}
export const replay = async(item: Entry) => playSelection(item.song ? 'recent' : item.list, item.id, item.song ? [item.song] : undefined)
