import { queueLayout } from './logic'
import { Dialog } from './ui'
import { stop } from '@/core/player/player'
import { setPlayListId, setPlayMusicInfo, updatePlayIndex } from '@/core/player/playInfo'
import { clearPlayedList } from '@/core/player/playedList'
import { overwriteListMusics } from '@/core/list'
import { LIST_IDS } from '@/config/constant'
import playerActions from '@/store/player/action'
import { useNotice } from './notice'
import { Action, Label, row as inline } from './Controls'
import { useRef } from 'react'
import { clearTempPlayeList } from '@/core/player/tempPlayList'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { usePlaying } from './usePlaying'
import SongRow from './SongRow'
import { usePlayInfo, usePlayerMusicInfo } from '@/store/player/hook'
import { getList } from '@/core/player/playInfo'
import { playSelection } from './playback'
import { useEffect, useMemo, useState } from 'react'
import { FlatList, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import player from '@/store/player/state'
import { moveTempToFront, removeTempPlayList } from '@/core/player/tempPlayList'

export default function Queue({close}:{close:()=>void}) {
  const theme = useTheme()
  const toast = useNotice()
  const [confirm, ask] = useState(false)
  const editing = useRef(false)
  const clear = async()=>{
    ask(false)
    try {
      await stop()
      clearTempPlayeList()
      clearPlayedList()
      setPlayListId(null)
      setPlayMusicInfo(null,null)
      setSongs([])
      close()
    } catch {toast('停止播放失败')}
  }
  // Detach the playing sequence before editing it. Never remove from the source playlist.
  const exclude = async(id:string)=>{
    if (editing.current || !playerListId || id===current.id) return
    editing.current=true
    const original=player.playMusicInfo.musicInfo
    try {
      const remaining=songs.filter((s):s is LX.Music.MusicInfo=>!('progress' in s) && s.id!==id)
      if (remaining.length!==songs.length-1) return
      await overwriteListMusics(LIST_IDS.TEMP,remaining)
      if (player.playInfo.playerListId!==playerListId || player.playMusicInfo.musicInfo!==original) return
      setPlayListId(LIST_IDS.TEMP)
      if (!player.playMusicInfo.isTempPlay && original) playerActions.setPlayMusicInfo(LIST_IDS.TEMP, original, false)
      clearPlayedList()
      updatePlayIndex()
      setSongs(remaining)
    } catch {toast('无法移除歌曲')} finally {editing.current=false}
  }
  const { playerListId } = usePlayInfo()
  const current = usePlayerMusicInfo()
  const [songs, setSongs] = useState<Array<LX.Music.MusicInfo | LX.Download.ListItem>>(() => getList(playerListId))
  useEffect(() => {
    const refresh = (ids?: string[]) => {
      if (ids && playerListId && !ids.includes(playerListId)) return
      setSongs(getList(playerListId).slice())
    }
    refresh()
    global.app_event.on('myListMusicUpdate', refresh)
    return () => { global.app_event.off('myListMusicUpdate', refresh) }
  }, [playerListId])
  const [items, setItems] = useState(() => [...player.tempPlayList])
  useEffect(() => {
    const update = () => { setItems([...player.tempPlayList]) }
    update()
    global.state_event.on('playTempPlayListChanged', update)
    return () => { global.state_event.off('playTempPlayListChanged', update) }
  }, [])
  const rows = useMemo(() => [
    ...items.map(item => ({ kind: 'later' as const, item })),
    ...songs.map(item => ({ kind: 'song' as const, item })),
  ], [items, songs])
  const ref = useRef<FlatList<typeof rows[number]>>(null)
  const [manual, browse] = useState(false)
  const playing = usePlaying()
  const mode = useSettingValue('player.togglePlayMethod')
  const index = rows.findIndex(r=>r.kind==='song' && ('progress' in r.item?r.item.metadata.musicInfo.id:r.item.id)===current.id)
  const [height, measure] = useState(0)
  const locate=()=>{
    if (index<0 || !height) return
    const layout=queueLayout(index,items.length)
    ref.current?.scrollToOffset({offset:Math.max(0,layout.offset+layout.length-64-height/3),animated:false})
  }
  useEffect(()=>{if(!manual) locate()},[index,height,manual,items.length])
  const button = (name: string, onPress: () => void) => (
    <TouchableOpacity accessibilityRole="button" style={{ padding: 10, minHeight: 46, justifyContent: 'center' }} onPress={onPress}>
      <Text size={14} color={theme['c-primary-font-active']}>{name}</Text>
    </TouchableOpacity>
  )
  return (
    <>
    <View style={[inline,{paddingHorizontal:16}]}>
      <View style={{flex:1}}><Label bold size={17}>播放队列 · {rows.length}</Label></View>
      <Action title="播放模式" icon={mode==='random'?'shuffle':'repeat'} active={mode==='singleLoop'} press={()=>updateSetting({'player.togglePlayMethod':mode==='random'?'singleLoop':mode==='singleLoop'?'listLoop':'random'})}/>
      {manual && index>=0 && <Action title="定位当前歌曲" icon="locate-outline" press={()=>browse(false)}/>}
      {!!rows.length && <Action title="清空播放队列" icon="trash-2" press={()=>ask(true)}/>}
      <Action title="关闭队列" icon="x" press={close}/>
    </View>
    <Dialog visible={confirm} dismiss={()=>ask(false)}>
      <Label bold size={18}>停止播放并清空队列？</Label>
      <Label muted>原歌单会保留。</Label>
      <View style={[inline,{justifyContent:'space-between'}]}>{button('取消',()=>ask(false))}{button('清空',()=>{void clear()})}</View>
    </Dialog>
    <FlatList ref={ref} getItemLayout={(_,i)=>queueLayout(i,items.length)} onLayout={e=>measure(e.nativeEvent.layout.height)} onScrollBeginDrag={()=>browse(true)} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18 }} data={rows} initialNumToRender={10} maxToRenderPerBatch={8} windowSize={7}
      keyExtractor={(row, index) => row.kind === 'song' ? 'song-' + row.item.id + '-' + (index - items.length) : 'later-' + row.item.musicInfo.id + '-' + index}
      ListHeaderComponent={<View>
        {!!items.length && <View style={[inline,{height:46,justifyContent:'space-between'}]}><Label muted>稍后播放 · {items.length}</Label>{button('清空稍后播放',clearTempPlayeList)}</View>}
      </View>}
      ListEmptyComponent={!current.id ? <Text color={theme['c-font-label']}>队列为空</Text> : null}
      renderItem={({ item: row, index }) => {
        if (row.kind === 'song') {
          const item = row.item
          const song = 'progress' in item ? item.metadata.musicInfo : item
          return <View>
            {items.length > 0 && index === items.length && <View style={{height:44,justifyContent:"center"}}><Label muted>当前列表 · {songs.length}</Label></View>}
            <View style={[inline,{height:64}]}><SongRow item={song} queue playing={playing} active={current.id === song.id}
              onPlay={() => { if (playerListId) void playSelection(playerListId, item.id) }} />
            {current.id!==song.id && <Action title="移出队列" icon="remove-circle-outline" size={18} press={()=>{void exclude(item.id)}}/>}</View>
          </View>
        }
        const item = row.item
        const song = 'progress' in item.musicInfo ? item.musicInfo.metadata.musicInfo : item.musicInfo
        return (
          <View style={{ flexDirection: 'row', alignItems: 'center', height:74, paddingVertical: 5 }}>
            <Text color={theme['c-font-label']} style={{ width: 32 }}>{index + 1}</Text>
            <View style={{flex:1}}><SongRow item={song} queue /></View>
            {index > 0 ? button('置顶', () => {
              moveTempToFront(item)
            }) : null}
            {button('移除', () => {
              const current = player.tempPlayList.indexOf(item)
              if (current >= 0) removeTempPlayList(current)
            })}
          </View>
        )
      }} />
    </>
  )
}
