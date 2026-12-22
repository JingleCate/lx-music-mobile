import { useEffect, useState, memo } from 'react'
import { Animated, Easing, Pressable, View, Text } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { Art, Label, row } from './Controls'
import Glyph from './Glyph'
import SongMenu from './SongMenu'
import type { Entry } from './library'
import { useLibraryValue } from './library'
import { space, textSize } from './design'

export function matchText(value:string,term:string|undefined,ink:string) {
  const query=term?.trim()
  if(!query)return value
  const start=value.toLowerCase().indexOf(query.toLowerCase())
  if(start<0)return value
  const end=start+query.length
  return <>{value.slice(0,start)}<Text style={{color:ink,fontWeight:'600'}}>{value.slice(start,end)}</Text>{value.slice(end)}</>
}

function PlayingWave() {
  const motion=useLibraryValue('motion')
  const [phase]=useState(()=>new Animated.Value(0))
  useEffect(()=>{
    if(!motion){phase.setValue(0);return}
    const loop=Animated.loop(Animated.timing(phase,{
      toValue:1,duration:1050,easing:Easing.linear,useNativeDriver:true,isInteraction:false,
    }))
    loop.start()
    return ()=>loop.stop()
  },[motion,phase])
  const bars=[0.35,0.85,0.5,1,0.4,0.7]
  return <View pointerEvents="none" accessibilityLabel="播放中" style={{
    position:'absolute',right:1,bottom:1,width:21,height:21,backgroundColor:'#080910bf',
    borderRadius:8,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:2,
  }}>
    {[0,1,2,3].map(i=><Animated.View key={i} style={{width:2,height:13,borderRadius:2,backgroundColor:'#fff',
      transform:[{scaleY:phase.interpolate({
        inputRange:[0,1/6,2/6,3/6,4/6,5/6,1],
        outputRange:Array.from({length:7},(_,j)=>bars[(i+j)%6]),
      })}],
    }}/>)}
  </View>
}

interface Props {
  listId?:string
  query?:string
  item: LX.Music.MusicInfo | Entry
  active?: boolean
  playing?: boolean
  queue?: boolean
  compact?: boolean
  onPlay?: () => void
}

export default function SongRow({ listId, item, active, playing, queue, compact, query, onPlay }: Props) {
  const song = 'list' in item ? item.song : item
  return <View style={[row,{ minHeight: queue?56:64, flex: 1 }]}>
    <Pressable disabled={!onPlay} accessibilityRole={onPlay ? 'button' : undefined} accessibilityState={{selected:active}}
      onPress={onPlay} style={({pressed}) => [row,{ minHeight: queue?56:64, flex: 1, gap: queue ? space.sm : 12, opacity: pressed ? 0.55 : 1 }]}>
      <SongContent query={query} item={item} active={active} queue={queue} compact={compact} playing={!!active && playing} />
    </Pressable>
    <SongMenu listId={listId} song={song} origin={'list' in item ? item : undefined} />
  </View>
}

const SongContent = memo(function SongContent({ item, active, playing, queue, compact, query }: Omit<Props, 'onPlay'>) {
  const theme = useTheme()
  const song = 'list' in item ? item.song : item
  return <>
      <View>
        <Art size={compact?36:44} url={song?.meta.picUrl} />
        {queue && playing && <PlayingWave/>}
      </View>
      <View style={{flex:1,gap:queue?2:4}}>
        <Label size={compact?15:textSize.song} medium active={active} bold={active}>{matchText(item.name,query,theme['c-primary-font-active'])}</Label>
        <Label muted size={13}>{matchText([item.singer, queue ? null : song?.meta.albumName].filter(Boolean).join(' · '),query,theme['c-primary-font-active'])}</Label>
      </View>
      {!queue && <View style={{minWidth:36,alignItems:"flex-end"}}>{active && playing ? <Glyph name="volume-2" size={17} color={theme['c-primary']} /> : <Label numeric muted size={12}>{song?.interval}</Label>}</View>}
  </>
})
