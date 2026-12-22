import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Light from './Light'
import { useCoverTone } from './coverTone'
import { transitions } from './motionSpec'
import { Pulse } from './Motion'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import Accent from './Accent'
import { useLrcPlay } from '@/plugins/lyric'
import { Button } from './gluestack'
import { usePlaying } from './usePlaying'
import { type LayoutRectangle, View, Animated, Pressable } from 'react-native'
import { useMemo, useRef, useEffect, useId, useState } from 'react'
import { useLibraryValue } from './library'
import { usePlayerTrackId, useProgress, usePlayerMusicInfo, useStatusText } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { useKeyboard } from '@/utils/hooks'
import { playNext, playPrev, togglePlay } from './playback'
import { Label, row, Action, Art } from './Controls'
import { canvas, dockOverlap, control, secondary } from './design'
import QueueButton from './QueueButton'
import Glyph from './Glyph'
const tabs = [['home','聆听'],['search','搜索'],['book-open','音乐库'],['sliders','设置']]

function Progress() {
  const {progress}=useProgress()
  const theme=useTheme()
  return <Accent pointerEvents="none" ink={theme['c-primary']} fraction={Math.min(1,Math.max(0,progress||0))} style={{position:'absolute',width:control.ring,height:control.ring}}/>
}

function Subtitle({playing,fallback}:{playing:boolean,fallback:string}) {
  const {text}=useLrcPlay(playing)
  return <Label size={13} muted>{playing && text?.trim() || fallback}</Label>
}

function Tab({icon,name,selected,press,motion}:{icon:string,name:string,selected:boolean,press:()=>void,motion:boolean}) {
  const theme=useTheme()
  return <Pressable accessibilityRole="tab" accessibilityState={{selected}} style={{flex:1,alignItems:'center',gap:4,paddingVertical:8}} onPress={press}>
    {({pressed})=><>
      <Pulse pressed={pressed && motion}>
        <Glyph name={icon} filled={selected} size={22} color={selected?theme['c-primary-font-active']:secondary(theme.isDark)}/>
      </Pulse>
      <Label muted bold={selected} active={selected} size={12}>{name}</Label>
    </>}
  </Pressable>
}

export const miniHeight=64
function MiniCover({url}:{url?:string|null}){
  const enabled=useLibraryValue('tint')
  const ref=useRef<View>(null)
  const id='halo'+useId().replace(/[^a-z0-9]/gi,'')
  const [ready,loaded]=useState(false)
  const color=useCoverTone(enabled?url:null,ready,ref)
  return <View style={{width:control.ring,height:control.ring,alignItems:'center',justifyContent:'center'}}>
    {enabled && color && <View pointerEvents="none" style={{position:'absolute',width:76,height:68}}>
      <Svg width="100%" height="100%">
        <Defs><RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0.45" stopColor={color} stopOpacity={0.25}/>
          <Stop offset="1" stopColor={color} stopOpacity={0}/>
        </RadialGradient></Defs>
        <Rect width="100%" height="100%" fill={'url(#'+id+')'}/>
      </Svg>
    </View>}
    <View ref={ref} collapsable={false} style={{borderRadius:21,overflow:'hidden'}}>
      <Art size={control.cover} url={url} onReady={()=>loaded(true)}/>
    </View>
    <Progress/>
  </View>
}

export function MiniContent({openPlayer}:{openPlayer:()=>void}) {
  const music = usePlayerMusicInfo()
  const playing = usePlaying()
  const status = useStatusText()
  return <>
        <Button onPress={openPlayer} style={[row, { flex: 1, gap: 12 }]}><MiniCover key={music.pic??music.id} url={music.pic}/><View style={{ flex: 1, gap: 4 }}><Label medium>{music.name}</Label><Subtitle playing={playing} fallback={(!playing && status ? status : music.singer) || ""}/></View></Button>
        <Action icon={playing ? 'pause' : 'play'} title={playing ? '暂停' : '播放'} press={togglePlay} /><QueueButton compact />
  </>
}

export default function BottomBar({ tab, go, openPlayer, measure }: {
  measure: (layout:LayoutRectangle)=>void
  tab: number, go: (index: number) => void, openPlayer: () => void
}) {
  const dockId='dock'+useId().replace(/[^a-z0-9]/gi,'')
  const { keyboardShown } = useKeyboard()
  const theme = useTheme()
  const currentId = usePlayerTrackId()
  const motion=useLibraryValue('motion')
  const hasMini=tab!==3 && !!currentId
  const offset=useSharedValue(0)
  const drag=useAnimatedStyle(()=>({transform:[{translateX:offset.value}]}))
  const opacity=useRef(new Animated.Value(1)).current
  useEffect(()=>{
    if(!motion) { opacity.setValue(1);return }
    opacity.setValue(0.75)
    const fade=Animated.timing(opacity,{toValue:1,...transitions.enter,useNativeDriver:true})
    fade.start()
    return ()=>fade.stop()
  },[currentId,motion,opacity])
  const gesture=useMemo(()=>Gesture.Pan().maxPointers(1).minDistance(12)
    .onUpdate(event=>{
      if(motion)offset.value=Math.abs(event.translationX)>Math.abs(event.translationY)?Math.min(38,Math.max(-38,event.translationX/3)):0
    })
    .onEnd(({translationX:x,translationY:y},success)=>{
      if(!success)return
      if(-y>40 && -y>Math.abs(x))runOnJS(openPlayer)()
      else if(Math.abs(x)>54 && Math.abs(x)>Math.abs(y)){
        if(x>0)runOnJS(playPrev)()
        else runOnJS(playNext)()
      }
    })
    .onFinalize(()=>{offset.value=withTiming(0,{duration:motion?150:0})}),
  [motion,offset,openPlayer])
  return <>
    {!keyboardShown && <View onLayout={e=>measure(e.nativeEvent.layout)} style={{
      backgroundColor:hasMini?"transparent":canvas(theme.isDark),marginTop:hasMini?-dockOverlap:0,
      borderTopLeftRadius:24,borderTopRightRadius:24,
      zIndex:3,paddingTop:control.top,
    }}>
      {hasMini && <View pointerEvents="none" style={{position:'absolute',left:0,right:0,top:0,bottom:0,overflow:'hidden',borderTopLeftRadius:24,borderTopRightRadius:24}}>
        <Light topOnly/>
        <Svg width="100%" height="100%">
          <Defs><LinearGradient id={dockId} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={theme.isDark?'#34343a':'#fff'} stopOpacity={0.94}/>
            <Stop offset="0.04" stopColor={canvas(theme.isDark)} stopOpacity={0.96}/>
            <Stop offset="0.16" stopColor={canvas(theme.isDark)} stopOpacity={1}/>
            <Stop offset="1" stopColor={canvas(theme.isDark)}/>
          </LinearGradient></Defs>
          <Rect width="100%" height="100%" fill={'url(#'+dockId+')'}/>
        </Svg>
      </View>}
      {hasMini && <GestureDetector gesture={gesture}><Reanimated.View collapsable={false} style={drag}><Animated.View style={[row, { opacity,marginHorizontal:control.inset,height:miniHeight,paddingVertical:7 }]}>
        <MiniContent openPlayer={openPlayer}/>
      </Animated.View></Reanimated.View></GestureDetector>}
      <View style={row}>{tabs.map(([icon,name],i)=><Tab key={name} icon={icon} name={name} selected={i===tab} motion={motion} press={()=>go(i)}/>)}</View>
    </View>}
  </>
}
