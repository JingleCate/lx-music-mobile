import { playback } from '@/core/player/session'
import { getListMusics, setTempList } from '@/core/list'
import { playListById } from '@/core/player/player'
import { setCurrentTime } from '@/plugins/player/utils'
import { LIST_IDS } from '@/config/constant'
import { toast } from '@/utils/tools'
import type { Entry } from './library'

export { togglePlay, playNext, playPrev, collectMusic, uncollectMusic } from '@/core/player/player'
export const seekTo = async(seconds: number) => playback.seek(() => setCurrentTime(seconds))

// The search, discovery and history views share one persistent temporary list.
// Serialize writes and skip superseded taps before invoking the player.
let writes = Promise.resolve()
let selection = 0
export async function playSelection(list: string, id: string, batch?: LX.Music.MusicInfoOnline[]) {
  const token = ++selection
  try {
    if (batch) {
      const write = writes.then(async() => {
        if (token === selection) await setTempList(list, batch)
      })
      writes = write.catch(() => {})
      await write
      list = LIST_IDS.TEMP
    } else if (list === LIST_IDS.TEMP) await writes
    if (token !== selection) return
    if (list !== LIST_IDS.DOWNLOAD) {
      const songs = await getListMusics(list)
      if (token !== selection) return
      if (!songs.some(item => item.id === id)) return toast('歌曲已从列表移除')
    }
    await playListById(list, id)
  } catch {
    if (token === selection) toast('无法播放，请查看播放诊断')
  }
}
export const replay = async(item: Entry) => playSelection(item.song ? 'recent' : item.list, item.id, item.song ? [item.song] : undefined)
