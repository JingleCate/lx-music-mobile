import { stop } from './playback'
import { setPlayListId, setPlayMusicInfo, updatePlayIndex } from '@/core/player/playInfo'
import { clearPlayedList } from '@/core/player/playedList'
import { overwriteListMusics } from '@/core/list'
import { LIST_IDS } from '@/config/constant'
import playerActions from '@/store/player/action'
import { clearTempPlayeList } from '@/core/player/tempPlayList'
import { getList } from '@/core/player/playInfo'
import player from '@/store/player/state'
import { moveTempToFront, removeTempPlayList } from '@/core/player/tempPlayList'
import { usePlayerListId, usePlayerTrackId } from '@/store/player/hook'
import { useRef, useEffect, useState } from 'react'
import { editQueue } from './playback'
import { reorder } from './logic'
import { useNotice } from './notice'

function snapshot<T>(previous:T[],next:readonly T[]){
  return previous.length===next.length && previous.every((item,i)=>item===next[i]) ? previous : [...next]
}

export function useQueue(close:()=>void,ask:(value:boolean)=>void){
  const toast=useNotice()
  const editing = useRef(false)
  const clear = async()=>{
    ask(false)
    try {
      await editQueue(async()=>{
        await stop()
        clearTempPlayeList()
        clearPlayedList()
        setPlayListId(null)
        setPlayMusicInfo(null,null)
        setSongs([])
        close()
      })
    } catch {toast('停止播放失败')}
  }
  // Detach the playing sequence before editing it. Never remove from the source playlist.
  const revise = async(id:string, to?:number)=>{
    if (editing.current || !playerListId || (to===undefined && id===currentId)) return
    editing.current=true
    const original=player.playMusicInfo.musicInfo
    try {
      const source=songs.filter((s):s is LX.Music.MusicInfo=>!('progress' in s))
      const from=source.findIndex(s=>s.id===id)
      if (source.length!==songs.length || from<0 || from===to) return
      const remaining=to===undefined ? source.filter(s=>s.id!==id) : reorder(source,from,to)
      await editQueue(async()=>{
        const latest=getList(playerListId)
        if(player.playInfo.playerListId!==playerListId || player.playMusicInfo.musicInfo!==original ||
          latest.length!==songs.length || latest.some((it,i)=>it.id!==songs[i].id))return
        await overwriteListMusics(LIST_IDS.TEMP,remaining)
        if (player.playInfo.playerListId!==playerListId || player.playMusicInfo.musicInfo!==original) return
        setPlayListId(LIST_IDS.TEMP)
        if (!player.playMusicInfo.isTempPlay && original) playerActions.setPlayMusicInfo(LIST_IDS.TEMP, original, false)
        clearPlayedList()
        updatePlayIndex()
        setSongs(remaining)
      })
    } catch {toast('无法更新播放队列')} finally {editing.current=false}
  }
  const playerListId = usePlayerListId()
  const currentId = usePlayerTrackId()
  const [songs, setSongs] = useState<Array<LX.Music.MusicInfo | LX.Download.ListItem>>(() => [...getList(playerListId)])
  useEffect(() => {
    const refresh = (ids?: string[]) => {
      if (ids && playerListId && !ids.includes(playerListId)) return
      setSongs(previous=>snapshot(previous,getList(playerListId)))
    }
    refresh()
    global.app_event.on('myListMusicUpdate', refresh)
    return () => { global.app_event.off('myListMusicUpdate', refresh) }
  }, [playerListId])
  const [items, setItems] = useState(() => [...player.tempPlayList])
  useEffect(() => {
    const update = () => { setItems(previous=>snapshot(previous,player.tempPlayList)) }
    update()
    global.state_event.on('playTempPlayListChanged', update)
    return () => { global.state_event.off('playTempPlayListChanged', update) }
  }, [])

  const reorderLater=(from:number,to:number)=>{
    if(items.length!==player.tempPlayList.length || items.some((it,i)=>it!==player.tempPlayList[i]))return
    const sorted=reorder(items,from,to)
    player.tempPlayList.splice(0,items.length,...sorted)
    global.state_event.playTempPlayListChanged({...player.tempPlayList})
  }
  const removeLater=(item:typeof items[number])=>{
    const index=player.tempPlayList.indexOf(item)
    if(index>=0)removeTempPlayList(index)
  }
  return {currentId,playerListId,items,songs,editing,clear,revise,reorderLater,removeLater,
    moveTempToFront,clearTempPlayeList}
}
