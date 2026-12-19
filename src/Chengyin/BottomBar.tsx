import { Pulse } from './Motion'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import Accent from './Accent'
import { useLrcPlay } from '@/plugins/lyric'
import { Button } from './gluestack'
import { usePlaying } from './usePlaying'
import { findNodeHandle, NativeModules, type LayoutRectangle, View, PanResponder, Animated, Pressable } from 'react-native'
import { useRef, useEffect, useId, useState } from 'react'
import { useLibraryValue } from './library'
import { useProgress, usePlayerMusicInfo, useStatusText } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { useKeyboard } from '@/utils/hooks'
import { playNext, playPrev, togglePlay } from './playback'
import { Label, row, Action, Art } from './Controls'
import { canvas, dockOverlap } from './design'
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
  return <Pressable accessibilityRole="tab" accessibilityState={{selected}} style={{flex:1,alignItems:'center',gap:4,paddingVertical:10}} onPress={press}>
    {({pressed})=><>
      <Pulse pressed={pressed && motion}>
        <Glyph name={icon} filled={selected} size={23} color={theme[selected?'c-primary-font-active':'c-font-label']}/>
      </Pulse>
      <Label muted bold={selected} active={selected} size={11}>{name}</Label>
    </>}
  </Pressable>
}

export const miniHeight=64
function MiniCover({url}:{url?:string|null}){
  const enabled=useLibraryValue('tint')
  const ref=useRef<View>(null)
  const id='halo'+useId().replace(/[^a-z0-9]/gi,'')
  const [ready,loaded]=useState(false)
  const [color,setColor]=useState<string|null>(null)
  useEffect(()=>{
    if(!ready||!enabled||!url||!NativeModules.ChengyinArtwork)return
    let live=true
    const timer=setTimeout(()=>{
      const tag=findNodeHandle(ref.current)
      if(tag)void NativeModules.ChengyinArtwork.sample(tag).then((value:string|null)=>{
        if(live)setColor(value)
      }).catch(()=>{})
    },300)
    return ()=>{live=false;clearTimeout(timer)}
  },[enabled,ready,url])
  return <View style={{width:50,height:50,alignItems:'center',justifyContent:'center'}}>
    {enabled && color && <View pointerEvents="none" style={{position:'absolute',width:82,height:74}}>
      <Svg width="100%" height="100%">
        <Defs><RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0.45" stopColor={color} stopOpacity={0.42}/>
          <Stop offset="1" stopColor={color} stopOpacity={0}/>
        </RadialGradient></Defs>
        <Rect width="100%" height="100%" fill={'url(#'+id+')'}/>
      </Svg>
    </View>}
    <View ref={ref} collapsable={false} style={{borderRadius:21,overflow:'hidden'}}>
      <Art size={42} url={url} onReady={()=>loaded(true)}/>
    </View>
    <Progress/>
  </View>
}

export function MiniContent({openPlayer}:{openPlayer:()=>void}) {
  const music = usePlayerMusicInfo()
  const playing = usePlaying()
  const status = useStatusText()
  return <>
        <Button onPress={openPlayer} style={[row, { flex: 1, gap: 12 }]}><MiniCover key={music.pic??music.id} url={music.pic}/><View style={{ flex: 1, gap: 1 }}><Label bold>{music.name}</Label><Subtitle playing={playing} fallback={(!playing && status ? status : music.singer) || ""}/></View></Button>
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
  const motion=useLibraryValue('motion')
  const hasMini=tab!==3 && !!music.id
  const offset=useRef(new Animated.Value(0)).current
  const opacity=useRef(new Animated.Value(1)).current
  useEffect(()=>{
    if(!motion) { opacity.setValue(1);return }
    opacity.setValue(0.5)
    const fade=Animated.timing(opacity,{toValue:1,duration:240,useNativeDriver:true})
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
    {!keyboardShown && <View onLayout={e=>measure(e.nativeEvent.layout)} style={{
      backgroundColor:hasMini?"transparent":canvas(theme.isDark),marginTop:hasMini?-dockOverlap:0,
      borderTopLeftRadius:20,borderTopRightRadius:20,
      zIndex:3,paddingTop:4,
    }}>
      {hasMini && <View pointerEvents="none" style={{position:'absolute',left:0,right:0,top:0,bottom:0,overflow:'hidden',borderTopLeftRadius:22,borderTopRightRadius:22}}>
        <Svg width="100%" height="100%">
          <Defs><LinearGradient id="dock" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={theme.isDark?'#34343a':'#fff'} stopOpacity={0.9}/>
            <Stop offset="0.07" stopColor={canvas(theme.isDark)} stopOpacity={0.93}/>
            <Stop offset="0.23" stopColor={canvas(theme.isDark)} stopOpacity={1}/>
            <Stop offset="1" stopColor={canvas(theme.isDark)}/>
          </LinearGradient></Defs>
          <Rect width="100%" height="100%" fill="url(#dock)"/>
        </Svg>
      </View>}
      {hasMini && <Animated.View {...gestures.panHandlers} style={[row, { transform:[{translateX:offset}],opacity,marginHorizontal:14,height:miniHeight,paddingVertical:7 }]}>
        <MiniContent openPlayer={openPlayer}/>
      </Animated.View>}
      <View style={row}>{tabs.map(([icon,name],i)=><Tab key={name} icon={icon} name={name} selected={i===tab} motion={motion} press={()=>go(i)}/>)}</View>
    </View>}
  </>
}
