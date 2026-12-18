import { Button } from './gluestack'
import { usePlaying } from './usePlaying'
import { View, PanResponder, Animated } from 'react-native'
import { useRef, useEffect } from 'react'
import { useLibraryValue } from './library'
import { useProgress, usePlayerMusicInfo, useStatusText } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { useKeyboard } from '@/utils/hooks'
import { playNext, playPrev, togglePlay } from './playback'
import { Label, row, Action, Art } from './Controls'
import { surfaceColor, radius } from './design'
import QueueButton from './QueueButton'
import Glyph from './Glyph'
const tabs = [['home','聆听'],['search','搜索'],['book-open','音乐库'],['sliders','设置']]

function Progress() {
  const {progress}=useProgress()
  const theme=useTheme()
  return <View pointerEvents="none" style={{position:'absolute',height:2,bottom:0,left:14,right:14,backgroundColor:theme['c-border-background']}}>
    <View style={{height:2,width:(Math.min(1,Math.max(0,progress||0))*100+'%') as `${number}%`,backgroundColor:theme['c-primary']}}/>
  </View>
}

export default function BottomBar({ tab, go, openPlayer }: {
  tab: number, go: (index: number) => void, openPlayer: () => void
}) {
  const { keyboardShown } = useKeyboard()
  const theme = useTheme()
  const music = usePlayerMusicInfo()
  const playing = usePlaying()
  const status = useStatusText()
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
    {!keyboardShown && <>
      {tab !== 3 && !!music.id && <Animated.View {...gestures.panHandlers} style={[row, { transform:[{translateX:offset}],opacity, elevation:3,marginBottom:4,marginHorizontal: 12, backgroundColor: surface, padding: 7, borderRadius: radius.card }]}>
        <Button onPress={openPlayer} style={[row, { flex: 1, gap: 10 }]}><Art url={music.pic} /><View style={{ flex: 1, gap: 4 }}><Label bold>{music.name}</Label><Label size={12} muted>{!playing && status ? status : music.singer}</Label></View></Button>
        <Action icon={playing ? 'pause' : 'play'} title={playing ? '暂停' : '播放'} press={togglePlay} /><QueueButton compact />
        <Progress/>
      </Animated.View>}
      <View style={[row,{borderTopWidth:0.5,borderColor:theme['c-border-background']}]}>{tabs.map(([icon, name], i) => <Button key={name} accessibilityRole="tab" accessibilityState={{ selected: i === tab }} android_ripple={{ color: theme['c-primary-alpha-800'], borderless: false }} style={{ flex: 1, alignItems: 'center', gap: 5, paddingVertical: 11 }} onPress={() => go(i)}>
        <Glyph name={icon} filled={i === tab} size={21} color={theme[i === tab ? 'c-primary-font-active' : 'c-font-label']} /><Label muted active={i === tab} size={11} bold={i === tab}>{name}</Label>
      </Button>)}</View>
    </>}
  </>
}
