import { useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { LIST_IDS } from '@/config/constant'
import { usePlaying } from './usePlaying'
import { Action, Art, Label, ListStatus, row } from './Controls'
import { Button, FieldInput } from './gluestack'
import { useNotice } from './notice'
import { type Entry } from './library'
import SongRow from './SongRow'

type Track = LX.Music.MusicInfo | Entry
export type Cover = { id:string, name:string, img?:string, author?:string, desc?:string, time?:string, play_count?:string, chart?:boolean }
export type Bookmark = Cover & { source:LX.OnlineSource }
export const picture = (item?:Track) => item && ('list' in item ? item.song : item)?.meta.picUrl

interface Props<T extends Track> {
  info: Cover
  tracks: T[]
  total?: number
  back: () => void
  play: (song:T, batch?:T[]) => void
  all?: () => Promise<T[]>
  favorite?: boolean
  toggle?: () => void
  busy?: boolean
  retry?: () => void
  more?: () => void
  empty?: () => void
  listId?: string
}
export default function Collection<T extends Track>({info, tracks, total, back, play, all, favorite, toggle, busy, retry, more, empty, listId}:Props<T>) {
  const t = useTheme()
  const toast = useNotice()
  const current = usePlayerMusicInfo()
  const playing = usePlaying()
  const [filter, search] = useState<string|null>(null)
  const [expanded, expand] = useState(false)
  const [working, wait] = useState(false)
  const [compact, collapse] = useState(false)
  const live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const data = useMemo(() => {
    const q = filter?.trim().toLowerCase()
    return q ? tracks.filter(s => (s.name+' '+s.singer).toLowerCase().includes(q)) : tracks
  },[tracks,filter])
  const run = async(action:'play'|'shuffle'|'queue') => {
    if (working || !tracks.length) return
    wait(true)
    try {
      const songs = all ? await all() : tracks
      if (!live.current || !songs.length) return
      if (action === 'queue') {
        const items:LX.Player.TempPlayListItem[] = []
        for (const item of songs) {
          const song = 'list' in item ? item.song : item
          if (song && 'meta' in song) items.push({listId:LIST_IDS.PLAY_LATER,musicInfo:song})
        }
        if (items.length) addTempPlayList(items)
        toast('已加入稍后播放 · '+items.length+' 首')
      } else {
        if (action === 'shuffle') {
          const { updateSetting } = await import('@/core/common')
          if (!live.current) return
          updateSetting({'player.togglePlayMethod':'random'})
        }
        play(songs[action === 'shuffle' ? Math.floor(Math.random()*songs.length) : 0],songs)
      }
    } catch { toast('获取歌单失败，请重试') } finally { if (live.current) wait(false) }
  }
  const meta = [info.author, info.time, info.play_count && info.play_count+' 次播放'].filter(Boolean).join(' · ')
  const toolbar = !!tracks.length && <View style={[row,{paddingHorizontal:16,backgroundColor:t['c-content-background']}]}>
      <Button disabled={working} style={{flex:1,padding:14}} onPress={()=>{void run('play')}}><Label bold active>{working?'加载中…':'播放全部'}</Label></Button>
      <Action icon="shuffle" title="随机播放" press={()=>{void run('shuffle')}}/>
      {listId!=='recent' && <Action icon="playlist" title="加入稍后播放" press={()=>{void run('queue')}}/>}
    </View>
  return <View style={{flex:1}}>
    <View style={[row,{paddingHorizontal:8}]}>
      <Action icon="chevron-left" title="返回" press={back}/>
      <View style={{flex:1}}><Label bold size={17}>{compact ? info.name : info.chart ? '排行榜' : '歌单'}</Label></View>
      {toggle && <Action icon="heart" title={favorite?'取消收藏':'收藏歌单'} active={favorite} press={toggle}/>}
      <Action icon="search" title="歌单内搜索" active={filter!==null} press={()=>search(filter===null?'':null)}/>
    </View>
    {filter!==null && <FieldInput autoFocus value={filter} onChangeText={search} placeholder={more?'搜索已加载歌曲':'搜索歌名或歌手'} placeholderTextColor={t['c-font-label']} style={{height:46,marginHorizontal:20,color:t['c-font']}}/>}
    <FlatList<T | null> data={[null,...data]} stickyHeaderIndices={[1]} windowSize={7} maxToRenderPerBatch={8} keyboardShouldPersistTaps="handled"
      onScroll={e=>collapse(e.nativeEvent.contentOffset.y>100)} scrollEventThrottle={64}
      contentContainerStyle={{paddingHorizontal:18,paddingBottom:24}}
      ListHeaderComponent={<View style={{backgroundColor:t['c-primary-alpha-800'],borderRadius:20,padding:16,marginVertical:10,gap:12}}>
        <View style={[row,{gap:14}]}><Art size={94} url={info.img || picture(tracks[0])}/>
          <View style={{flex:1,gap:7}}><Label size={19} bold lines={2}>{info.name}</Label>
            {!!meta && <Label size={12} lines={2}>{meta}</Label>}
            <Label size={13} muted>{total || tracks.length} 首</Label>
          </View>
        </View>
        {!!info.desc && <Button onPress={()=>expand(!expanded)}><Label size={13} lines={expanded?0:2}>{info.desc}</Label></Button>}
      </View>}

      ListEmptyComponent={null}
      keyExtractor={item=>item?'song:'+item.id:'controls'}
      renderItem={({item,index})=>item===null ? <View>{toolbar}</View> : <View style={row}>
        <View style={{width:30}}><Label size={12} active={item.id===current.id || (!!info.chart && index<=3)} muted>{String(index).padStart(2,'0')}</Label></View>
        <SongRow item={item} active={item.id===current.id} playing={playing} onPlay={()=>play(item)}/>
      </View>}
      ListFooterComponent={busy?<ListStatus busy icon="music" message="加载中"/>:retry?<ListStatus icon="refresh-cw" message="加载失败" action="重试" onPress={retry}/>:more?<Button style={{padding:16,alignItems:'center'}} onPress={more}><Label active>加载更多</Label></Button>:!data.length?<ListStatus icon="music" message={filter?'没有匹配结果':'暂无歌曲'} action={empty?'搜索歌曲':undefined} onPress={empty}/>:null}
    />
  </View>
}
