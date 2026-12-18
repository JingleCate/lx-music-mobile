import Accent from './Accent'
import { useLrcPlay } from '@/plugins/lyric'
import { Button } from './gluestack'
import { usePlaying } from './usePlaying'
import { type LayoutRectangle, View, PanResponder, Animated, Pressable } from 'react-native'
import { useRef, useEffect } from 'react'
import { useLibraryValue } from './library'
import { useProgress, usePlayerMusicInfo, useStatusText } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { useKeyboard } from '@/utils/hooks'
import { playNext, playPrev, togglePlay } from './playback'
import { Label, row, Action, Art } from './Controls'
import { surfaceColor } from './design'
import QueueButton from './QueueButton'
import Glyph from './Glyph'
const tabs = [['home','聆听'],['search','搜索'],['book-open','音乐库'],['sliders','设置']]

function Progress() {
  const {progress}=useProgress()
  const theme=useTheme()
  return <Accent pointerEvents="none" ink={theme['c-primary']} fraction={Math.min(1,Math.max(0,progress||0))} style={{position:'absolute',width:50,height:50}}/>
}

function Subtitle({playing,fallback}:{playing:boolean,fallback:string}) {
  const {text}=useLrcPlay(playing)
  return <Label size={12} muted>{playing && text?.trim() || fallback}</Label>
}

function Tab({icon,name,selected,press,motion}:{icon:string,name:string,selected:boolean,press:()=>void,motion:boolean}) {
  const theme=useTheme()
  const scale=useRef(new Animated.Value(1)).current
  const bounce=()=>{
    if(motion) Animated.sequence([
      Animated.timing(scale,{toValue:0.8,duration:70,useNativeDriver:true}),
      Animated.spring(scale,{toValue:1,speed:24,bounciness:12,useNativeDriver:true}),
    ]).start()
    press()
  }
  return <Pressable accessibilityRole="tab" accessibilityState={{selected}} style={{flex:1,alignItems:'center',gap:4,paddingVertical:10}} onPress={bounce}>
    <Animated.View style={{transform:[{scale}]}}>
      <Glyph name={icon} filled={selected} size={23} color={theme[selected?'c-primary-font-active':'c-font-label']}/>
    </Animated.View>
    <Label muted size={11}>{name}</Label>
  </Pressable>
}

export const miniHeight=64

export function MiniContent({openPlayer}:{openPlayer:()=>void}) {
  const music = usePlayerMusicInfo()
  const playing = usePlaying()
  const status = useStatusText()
  return <>
        <Button onPress={openPlayer} style={[row, { flex: 1, gap: 10 }]}><View style={{width:50,height:50,alignItems:'center',justifyContent:'center'}}>
          <View style={{borderRadius:21,overflow:'hidden'}}><Art size={42} url={music.pic}/></View><Progress/>
        </View><View style={{ flex: 1, gap: 4 }}><Label bold>{music.name}</Label><Subtitle playing={playing} fallback={(!playing && status ? status : music.singer) || ""}/></View></Button>
        <Action icon={playing ? 'pause' : 'play'} title={playing ? '暂停' : '播放'} press={togglePlay} /><QueueButton compact />
  </>
}

export default function BottomBar({ tab, go, openPlayer, measure }: {
  measure: (layout:LayoutRectangle)=>void
  tab: number, go: (index: number) => void, openPlayer: () => void
}) {
  const { keyboardShown } = useKeyboard()
  const theme = useTheme()
  const music = usePlayerMusicInfo()
  const surface = surfaceColor(theme.isDark)
  const motion=useLibraryValue('motion')
  const offset=useRef(new Animated.Value(0)).current
  const opacity=useRef(new Animated.Value(1)).current
  useEffect(()=>{
    if(!motion) { opacity.setValue(1);return }
    opacity.setValue(0.35)
    const fade=Animated.timing(opacity,{toValue:1,duration:200,useNativeDriver:true})
    fade.start()
    return ()=>fade.stop()
  },[music.id,motion,opacity])
  const reset=()=>Animated.spring(offset,{toValue:0,useNativeDriver:true}).start()
  const gestures=PanResponder.create({
    onMoveShouldSetPanResponderCapture:(_,g)=>Math.abs(g.dx)>12||g.dy< -12,
    onPanResponderMove:(_,g)=>{if(motion) offset.setValue(Math.min(38,Math.max(-38,g.dx/3)))},
    onPanResponderRelease:(_,g)=>{
      reset()
      if(-g.dy>40 && -g.dy>Math.abs(g.dx)) openPlayer()
      else if(g.dx>54) void playPrev()
      else if(g.dx< -54) void playNext()
    },
    onPanResponderTerminate:()=>{reset()},
  })
  return <>
    {!keyboardShown && <View onLayout={e=>measure(e.nativeEvent.layout)} style={{backgroundColor:surface,borderTopLeftRadius:22,borderTopRightRadius:22,elevation:5}}>
      {tab !== 3 && !!music.id && <Animated.View {...gestures.panHandlers} style={[row, { transform:[{translateX:offset}],opacity,marginHorizontal:14,height:miniHeight,paddingVertical:7 }]}>
        <MiniContent openPlayer={openPlayer}/>
      </Animated.View>}
      <View style={row}>{tabs.map(([icon,name],i)=><Tab key={name} icon={icon} name={name} selected={i===tab} motion={motion} press={()=>go(i)}/>)}</View>
    </View>}
  </>
}
