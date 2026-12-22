import { heroHeight } from './CoverTransition'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { dockOverlap, textSize } from './design'
import { useStatusbarHeight } from '@/store/common/hook'
import Accent from './Accent'
import Glyph from './Glyph'
import { useEffect, useMemo, useId, useRef, useState } from 'react'
import { Animated, FlatList, View, useWindowDimensions } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { usePlayerTrackId } from '@/store/player/hook'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { LIST_IDS } from '@/config/constant'
import { usePlaying } from './usePlaying'
import { Action, Art, Label, ListStatus, row } from './Controls'
import { Button } from './gluestack'
import { useNotice } from './notice'
import { type Entry } from './library'
import SongRow from './SongRow'

type Track = LX.Music.MusicInfo | Entry
export type Cover = { id:string, name:string, img?:string, author?:string, desc?:string, time?:string, play_count?:string, chart?:boolean }
export type Bookmark = Cover & { source:LX.OnlineSource }
export const picture = (item?:Track) => item && ('list' in item ? item.song : item)?.meta.picUrl

interface Props<T extends Track> {
  heroOpacity?:Animated.AnimatedInterpolation<number>
  trackScroll?:(y:number)=>void
  info: Cover
  tracks: T[]
  total?: number
  back: () => void
  play: (song:T, batch?:T[]) => void
  all?: () => Promise<T[]>
  favorite?: boolean
  toggle?: () => void
  busy?: boolean
  appending?: boolean
  refresh?: () => void
  retry?: () => void
  more?: () => void
  empty?: () => void
  listId?: string
}
export default function Collection<T extends Track>({info, trackScroll, heroOpacity, tracks, total, back, play, all, favorite, toggle, busy, appending, refresh, retry, more, empty, listId}:Props<T>) {
  const t = useTheme()
  const shade='back'+useId().replace(/[^a-z0-9]/gi,'')
  const toast = useNotice()
  const currentId = usePlayerTrackId()
  const playing = usePlaying()
  const top = useStatusbarHeight()
  const [expanded, expand] = useState(false)
  const [working, wait] = useState(false)
  const [compact, collapse] = useState(false)
  const pinned=useRef(false)
  const live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const data = useMemo(()=>[null,...tracks],[tracks])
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
  const {width,height}=useWindowDimensions()
  const coverHeight=heroHeight(width,height)
  const titleSize=width<360 || info.name.length>18 ? 22 : textSize.hero
  const bg = t['c-content-background']
  const actions = <View style={row}>
    {toggle && <Action icon="heart" size={22} title={favorite?'取消收藏':'收藏歌单'} active={favorite} press={toggle}/>}
    <Button accessibilityRole="button" accessibilityLabel={working?'加载中':'播放全部'}
      accessibilityState={{busy:working,disabled:working||!tracks.length}} disabled={working||!tracks.length}
      onPress={()=>{void run('play')}} style={({pressed})=>({width:44,height:44,borderRadius:22,
        backgroundColor:pressed?t['c-primary-alpha-800']:'transparent',alignItems:'center',justifyContent:'center',
        opacity:working||!tracks.length?0.45:pressed?0.72:1})}>
      <Glyph name={working?'more':'circle-play'} size={24} color={t['c-font']}/>
    </Button>
  </View>
  const toolbar = !!tracks.length && <View style={[row,{backgroundColor:bg,minHeight:56}]}>
    <View style={{flex:1}}><Label bold>{total || tracks.length} 首歌曲</Label></View>
    <Action icon="shuffle" title="随机播放" press={()=>{void run('shuffle')}}/>
    {listId!=='recent' && <Action icon="playlist" title="加入稍后播放" press={()=>{void run('queue')}}/>}
  </View>
  return <View style={{flex:1,marginTop:-top,backgroundColor:bg}}>
    {!compact && <>
      <View pointerEvents="none" style={{position:'absolute',top:0,left:0,right:0,height:top+102,zIndex:1}}>
        <Svg width="100%" height="100%">
          <Defs><LinearGradient id={shade} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#080d17" stopOpacity={0.44}/>
            <Stop offset="0.4" stopColor="#080d17" stopOpacity={0.36}/>
            <Stop offset="1" stopColor="#080d17" stopOpacity={0}/>
          </LinearGradient></Defs>
          <Rect width="100%" height="100%" fill={'url(#'+shade+')'}/>
        </Svg>
      </View>
      <Button accessibilityLabel="返回" accessibilityRole="button" onPress={back}
        style={({pressed})=>({position:'absolute',top:top+4,left:8,zIndex:2,width:48,height:48,alignItems:'center',justifyContent:'center',opacity:pressed?0.6:1})}>
        <Glyph name="chevron-left" color="#fff" size={27}/>
      </Button>
    </>}
    {compact && <View style={[row,{position:"absolute",top:0,left:0,right:0,zIndex:2,paddingTop:top,backgroundColor:bg,paddingHorizontal:8}]}>
      <Action icon="chevron-left" title="返回" press={back}/>
      <View style={{flex:1}}><Label bold size={17}>{info.name}</Label></View>
      {actions}
    </View>}
    <FlatList<T | null> onRefresh={refresh} refreshing={!!busy && !appending && !!tracks.length}
      onEndReachedThreshold={0.55} onEndReached={busy || retry ? undefined : more} progressViewOffset={top+44} data={data} initialNumToRender={Math.max(4,Math.ceil((height-coverHeight)/64)+1)} windowSize={7} maxToRenderPerBatch={4} keyboardShouldPersistTaps="handled"
      onScroll={e=>{
        trackScroll?.(e.nativeEvent.contentOffset.y)
        const next=e.nativeEvent.contentOffset.y>coverHeight-top-(pinned.current?116:108)
        if(next!==pinned.current){pinned.current=next;collapse(next)}
      }} scrollEventThrottle={32}
      contentContainerStyle={{paddingHorizontal:20,paddingBottom:24+dockOverlap}}
      ListHeaderComponent={<View style={{gap:12}}>
        <Animated.View style={{marginHorizontal:-20,overflow:'hidden',opacity:heroOpacity??1}}>
          <Art wide size={coverHeight} url={info.img || picture(tracks[0])}/>
          <Accent pointerEvents="none" ink={bg} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/>
        </Animated.View>
        <View style={{marginTop:-72,gap:8}}>
          <View style={[row,{gap:4,minHeight:48}]}>
            <View style={{flex:1}}><Label size={titleSize} bold lines={2}>{info.name}</Label></View>
            {actions}
          </View>
          {!!meta && <Label muted size={13} lines={2}>{meta}</Label>}
          {!!info.desc && <Button onPress={()=>expand(!expanded)}><Label muted size={13} lines={expanded?0:2}>{info.desc}</Label></Button>}
        </View>
      </View>}

      ListEmptyComponent={null}
      keyExtractor={item=>item?'song:'+item.id:'controls'}
      renderItem={({item,index})=>item===null ? <View>{toolbar}</View> : <View style={row}>
        <View style={{width:32}}><Label numeric size={12} active={item.id===currentId || (!!info.chart && index<=3)} muted>{String(index).padStart(2,'0')}</Label></View>
        <SongRow listId={listId} item={item} active={item.id===currentId} playing={playing} onPlay={()=>play(item)}/>
      </View>}
      ListFooterComponent={busy && (appending || !tracks.length)?<ListStatus busy icon="music" message="加载中"/>:retry?<ListStatus icon="refresh-cw" message="加载失败" action="重试" onPress={retry}/>:!tracks.length?<ListStatus icon="music" message="暂无歌曲" action={empty?'搜索歌曲':undefined} onPress={empty}/>:null}
    />
  </View>
}
