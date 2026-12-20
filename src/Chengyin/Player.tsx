import { LyricBackdrop } from './Words'
import { useCoverTone } from './coverTone'
import { control } from './design'
import { Pulse } from './Motion'
import Entrance from './Entrance'
import Tonearm from './Tonearm'
import { type FlowClock, Flow, GraphiteDeck, Reflection, NavigationFade } from './Surface'
import { MiniContent, miniHeight } from './BottomBar'
import { lyricIndex } from './logic'
import { usePlaying } from './usePlaying'
import Debug from './Debug'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useCallback, useLayoutEffect, useEffect, useRef, useMemo, useState } from 'react'
import { type LayoutRectangle, requireNativeComponent, type ViewProps, Animated, Easing, AppState, View, Pressable, useWindowDimensions } from 'react-native'
import Glyph from './Glyph'
import PagerView from 'react-native-pager-view'
import SeekBar from './SeekBar'
import { useDismiss } from './useDismiss'
import { useTheme } from '@/store/theme/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import { useProgress, usePlayerMusicInfo, useStatusText } from '@/store/player/hook'
import { togglePlay, playPrev, playNext, collectMusic, uncollectMusic } from './playback'
import { getListMusics } from '@/core/list'
import { seekTo } from './playback'
import { Art, Label, Action, row, Sleep } from './Controls'
import QueueButton from './QueueButton'
import { useLibraryValue } from './library'
import Lyrics from '@/screens/PlayDetail/Vertical/Lyric'
import { useNotice } from './notice'

const Grooves = requireNativeComponent<ViewProps>('ChengyinGrooves')

export default function Player({ componentId, dock, dismiss, clock }: {clock?:FlowClock, componentId:string, dock?:LayoutRectangle, dismiss?:()=>void }) {
  const toast = useNotice()
  const song = usePlayerMusicInfo()
  const tint = useLibraryValue('tint')
  const motion = useLibraryValue('motion')
  const artwork = useRef<View>(null)
  const [loaded, ready] = useState<string | null | undefined>()
  const onArtworkReady = useCallback(() => ready(song.pic), [song.pic])
  const sampled = useCoverTone(tint ? song.pic : null, loaded === song.pic, artwork)
  const t = useTheme()
  const ownClock = useRef({phase:0,generation:0}).current
  const [expired,expire]=useState<string>()
  const url=tint ? song.pic : null
  useEffect(()=>{
    expire(undefined)
    if(!url || sampled)return
    const timer=setTimeout(()=>expire(url),1100)
    return ()=>clearTimeout(timer)
  },[url,sampled])
  const lastColor = useRef<string|null>(sampled ?? null)
  const color = !url ? t['c-primary'] : sampled ?? (expired===url ? t['c-primary'] : lastColor.current ?? (t.isDark?'#474955':'#c9cbd3'))
  const [previous, remember] = useState<string|null>(null)
  const [glow] = useState(()=>new Animated.Value(1))
  useLayoutEffect(() => {
    const before = lastColor.current
    lastColor.current = color
    if (!motion || !before || before === color) {
      remember(null)
      glow.setValue(1)
      return
    }
    remember(before)
    glow.setValue(0)
    const fade = Animated.timing(glow, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: true })
    fade.start(({finished})=>{if(finished)remember(null)})
    return () => fade.stop()
  }, [color, motion, glow])
  const playing = usePlaying()
  const status = useStatusText()
  const p = useProgress()
  const top = useStatusbarHeight()
  const { width, height } = useWindowDimensions()
  const landscape = width >= 600 && width > height
  const [frame, layout]=useState<LayoutRectangle>()
  const fullHeight=frame?.height ?? height
  const fullWidth=frame?.width ?? width
  const destination=dock && dock.height>90 && song.id ? dock.y + control.top : fullHeight
  const [pagerHeight,setPagerHeight]=useState(0)
  const [scrollY]=useState(()=>new Animated.Value(0))
  const scroll=useMemo(()=>Animated.event([{nativeEvent:{contentOffset:{y:scrollY}}}],{useNativeDriver:true}),[scrollY])
  const { offset, close, handlers } = useDismiss(componentId, Math.max(1,destination), motion, dismiss, !!frame && pagerHeight>0)
  const interpolate=(from:number,to:number)=>offset.interpolate({inputRange:[0,1],outputRange:[from,to],extrapolate:'clamp'})
  const small = height - top < 690
  const inset = width < 360 ? 18 : 28
  const size = landscape ? Math.max(120, Math.min(width * 0.44, height - top - 84)) : Math.max(128, Math.min(width - inset * 2, height - top - (small ? 310 : 350), 420))
  const [seek, preview] = useState<number | null>(null)
  useEffect(() => { preview(null) }, [song.id])
  const mode = useSettingValue('player.togglePlayMethod')
  const [page, setPage] = useState(0)
  const [foreground, setForeground] = useState(AppState.currentState === 'active')
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => setForeground(state === 'active'))
    return () => sub.remove()
  }, [])
  const [arm] = useState(()=>new Animated.Value(playing ? 1 : 0))
  const trackId = useRef(song.id)
  const [swipe] = useState(()=>new Animated.Value(0))
  useEffect(() => {
    const move = (toValue:number,duration:number)=>Animated.timing(arm,{toValue,duration:motion?duration:0,easing:Easing.inOut(Easing.cubic),useNativeDriver:true})
    const changed=trackId.current!==song.id
    trackId.current=song.id
    const movement = !playing ? move(0,310) : changed ? Animated.sequence([move(0,210),move(1,460)]) : move(1,390)
    movement.start()
    return () => movement.stop()
  }, [arm, motion, playing, song.id])
  const [spin] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!motion || !playing || !foreground || page) return
    let live = true
    const turn = (from: number) => {
      if (!live) return
      spin.setValue(from)
      Animated.timing(spin, { toValue: 1, duration: Math.max(1, Math.round(26000 * (1 - from))), isInteraction: false, easing: Easing.linear, useNativeDriver: true })
        .start(({ finished }) => { if (finished) turn(0) })
    }
    spin.stopAnimation(turn)
    return () => { live = false; spin.stopAnimation() }
  }, [motion, playing, foreground, page, spin])
  const cycle = () => {
    const next = mode === 'listLoop' ? 'random' : mode === 'random' ? 'singleLoop' : 'listLoop'
    updateSetting({ 'player.togglePlayMethod': next })
    toast(next === 'random' ? '随机播放' : next === 'singleLoop' ? '单曲循环' : '列表循环')
  }
  const [liked, like] = useState(false)
  useEffect(() => {
    let live = true
    const refresh = () => { void getListMusics('love').then(list => { if (live) like(list.some(s => s.id === song.id)) }) }
    refresh()
    global.app_event.on('myListMusicUpdate', refresh)
    return () => { live = false; global.app_event.off('myListMusicUpdate', refresh) }
  }, [song.id])
  const lines = useMemo(() => (song.lrc || '').split(/\r?\n/).flatMap(line => {
    const text = line.replace(/\[[^\]]+\]/g, '').trim()
    return text ? Array.from(line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g), m => ({ time: Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000), text })) : []
  }).sort((a, b) => a.time - b.time), [song.lrc])
  const index = lyricIndex(lines, (seek ?? p.nowPlayTime) * 1000)
  const transfer=motion && !page && !landscape && destination<fullHeight && pagerHeight>0 && !!song.pic
  const centerY=top+control.hit+pagerHeight/2+size*0.0275
  const diameter=size*0.49
  // The sheet already travels by destination. Only interpolate local coordinates here.
  const flight=useMemo(()=>{
    const dx=control.inset+control.ring/2-fullWidth/2
    const targetScale=control.cover/diameter
    const curve=(inputRange:number[],outputRange:number[])=>offset.interpolate({inputRange,outputRange,extrapolate:'clamp'})
    return {
      x:curve([0,0.18,0.55,0.88,1],[0,dx*0.05,dx*0.44,dx*0.93,dx]),
      y:Animated.subtract(curve([0,1],[0,miniHeight/2-centerY]),Animated.multiply(scrollY,curve([0,1],[1,0]))),
      scale:curve([0,0.32,0.88,1],[1,0.87,targetScale+0.06,targetScale]),
      rotation:spin.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']}),
      visible:curve([0,0.025,0.93,1],[0,1,1,0]),
      embedded:curve([0,0.025],[1,0]),
    }
  },[offset,scrollY,fullWidth,centerY,diameter,spin])
  const between = { ...row, justifyContent: 'space-between' as const }
  return <View accessibilityViewIsModal onLayout={e=>layout(e.nativeEvent.layout)} style={{position:'absolute',top:0,bottom:0,left:0,right:0,zIndex:100,elevation:12}}>
    <Animated.View style={{position:'absolute',left:0,right:0,top:0,height:fullHeight,
      transform:[{translateY:interpolate(0,destination)}],
      opacity:offset.interpolate({inputRange:[0,0.94,1],outputRange:[1,1,0]})}}>
    <Animated.View pointerEvents="none" style={{position:'absolute',top:0,left:0,right:0,height:fullHeight,
      backgroundColor:t['c-content-background'],transform:[
        {translateY:interpolate(0,(miniHeight-fullHeight)/2)},
        {scaleY:interpolate(1,miniHeight/Math.max(1,fullHeight))},
      ]}}/>
    <Animated.View style={{width:fullWidth,height:fullHeight,opacity:offset.interpolate({inputRange:[0,0.14,0.66,1],outputRange:[1,1,0,0]}),
      transform:[{translateY:interpolate(0,(miniHeight-fullHeight)/2)},{scale:interpolate(1,0.68)}]}}>
    <Animated.ScrollView onScroll={scroll} scrollEventThrottle={16} contentContainerStyle={{ flexGrow: 1, paddingTop: top, paddingBottom: small ? 6 : 16, backgroundColor: t['c-content-background'] }}>
    <View pointerEvents="none" style={{position:'absolute',top:0,bottom:0,left:0,right:0}}>
      <View style={{position:'absolute',top:0,left:0,right:0,bottom:0,opacity:t.isDark?0.10:0.08}}>
        {previous && <View style={{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:previous}}/>}
        <Animated.View style={{flex:1,backgroundColor:color,opacity:glow}}/>
      </View>
      <Flow previous={previous} blend={glow} clock={clock ?? ownClock} dark={t.isDark} color={color} running={playing && foreground && motion}/>
    </View>
    <Animated.View pointerEvents="none" style={{position:'absolute',top:0,bottom:0,left:0,right:0,
      backgroundColor:t['c-content-background'],opacity:swipe.interpolate({inputRange:[0,1],outputRange:[0,0.58],extrapolate:'clamp'})}}/>
    <NavigationFade dark={t.isDark}/>
    {tint && !!song.pic && <View pointerEvents="none" style={{position:'absolute',opacity:0,left:0,top:top}}>
      <View key={song.pic ?? song.id} ref={artwork} collapsable={false}><Art size={48} url={song.pic} onReady={onArtworkReady}/></View>
    </View>}
    <View {...handlers} style={[between, { paddingHorizontal: 12 }]}>
      <View style={{width:88,alignItems:'flex-start'}}><Action icon="chevron-down" title="返回" press={close} /></View>
      <View accessible accessibilityLabel={page ? '歌词' : '封面'} style={[row,{gap:6}]}>
        {[0,1].map(i=><Animated.View key={i} style={{height:4,borderRadius:3,backgroundColor:t['c-font'],
          width:motion?swipe.interpolate({inputRange:[0,1],outputRange:i?[6,18]:[18,6]}):page===i?18:6,
          opacity:page===i?0.78:0.24}}/>)}
      </View><View style={row}><Sleep compact /><Debug compact /></View>
    </View>
    <View style={{ flex: 1, flexDirection: landscape ? 'row' : 'column', alignItems: 'stretch' }}>
    <PagerView onLayout={e=>setPagerHeight(e.nativeEvent.layout.height)} onPageScroll={e => swipe.setValue(e.nativeEvent.position + e.nativeEvent.offset)} onPageSelected={e => setPage(e.nativeEvent.position)} style={{ flex: 1, minHeight: size + 26 }}>
      <View {...handlers} key="cover" collapsable={false} style={{ paddingTop:size*0.055,justifyContent: 'center', alignItems: 'center' }}><View style={{ width: size, height: size * 0.94, borderRadius: size * 0.1, backgroundColor: t.isDark ? '#202126' : '#fafafa', alignItems: 'center', justifyContent: 'center', borderWidth:1,borderColor:t.isDark?'#ffffff2a':'#ffffffbd',shadowColor:'#191a20',elevation:6 }}>
          {t.isDark && <GraphiteDeck radius={size*0.1-1}/>}
          <View style={{ width: size * 0.81, height: size * 0.81, borderRadius: size, backgroundColor: color, overflow:'hidden',borderWidth:t.isDark?2:size*0.012,borderColor:t.isDark?'#101115':'#ededee', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{position:'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius:size, backgroundColor: t.isDark ? '#111218f5' : '#77767a99', borderColor:t.isDark?'#ffffff24':'#ffffff55', borderWidth:t.isDark?1:3}} />
            <Grooves pointerEvents="none" style={{opacity:t.isDark?0.52:1,position:'absolute',width:'100%',height:'100%'}}/>
            {!t.isDark && <Reflection/>}
            <Animated.View style={{ opacity:transfer?flight.embedded:1, transform: [{rotate:flight.rotation}] }}><View style={{ borderRadius:size,overflow:'hidden',borderColor:t.isDark?'#ffffff40':'#ffffff99',borderWidth:t.isDark?0.8:1.2 }}><Art size={size * 0.49} url={song.pic} /></View></Animated.View>
          </View>
          <Tonearm dark={t.isDark} size={size} arm={arm}/>
        </View></View>
      <View key="lyrics" collapsable={false} style={{ flex: 1, paddingHorizontal: 14 }}>
        {song.lrc || song.lxlrc ? <LyricBackdrop.Provider value={color}><Lyrics visible={page===1} /></LyricBackdrop.Provider> : <View style={{flex:1,alignItems:'center',justifyContent:'center'}}><Label muted>暂无歌词</Label></View>}
      </View>
    </PagerView>
    <View style={{ flex: landscape ? 1 : undefined, justifyContent: 'center', paddingHorizontal: inset, gap: small ? 2 : 4 }}>
      <View style={between}><Entrance key={song.id}><View style={{ gap: 4 }}>
        <Label size={small ? 22 : 28} bold>{song.name}</Label>
        <Label muted size={13}>{[song.singer, song.album].filter(Boolean).join(' · ')}</Label>
      </View></Entrance><Action title={liked ? '取消喜欢' : '喜欢'} active={liked} icon="heart" press={liked ? uncollectMusic : collectMusic} /></View>
      <View style={{ minHeight: 32, justifyContent: 'center' }}>
        <Label muted size={14}>{seek === null && !playing && status ? status : page ? '' : lines[index]?.text}</Label>
      </View>
      <SeekBar key={song.id} duration={p.maxPlayTime} position={seek ?? p.nowPlayTime} dragging={seek !== null}
        preview={preview} commit={value => {
          void seekTo(value).catch(() => toast('无法跳转'))
          preview(null)
        }} />
      <View style={between}><Label muted active={seek !== null} numeric size={12}>{seek === null ? p.nowPlayTimeStr : Math.floor(seek / 60) + ':' + String(Math.floor(seek % 60)).padStart(2, '0')}</Label><Label muted numeric size={12}>{p.maxPlayTimeStr}</Label></View>
      <View style={[between,{ marginBottom: small ? 4 : 12 }]}>
        <Action title="播放模式" icon={mode === 'random' ? 'shuffle' : 'repeat'} active={mode === 'singleLoop'} press={cycle} />
        <Action title="上一首" icon="skip-back" press={() => { void playPrev() }} />
        <Pressable accessibilityRole="button" accessibilityLabel={playing ? '暂停' : '播放'} onPress={togglePlay} style={({ pressed }) => ({ opacity:pressed?0.85:1, borderRadius: 32, backgroundColor:t['c-font'], width: 64, height: 64, alignItems: 'center', justifyContent: 'center' })}>{({pressed})=><Pulse pressed={pressed} depth={0.96}><Glyph name={playing ? "pause" : "play"} color={t['c-content-background']} size={24} /></Pulse>}</Pressable>
        <Action title="下一首" icon="skip-forward" press={() => { void playNext() }} />
        <QueueButton compact />
      </View>
    </View>
    </View>
    </Animated.ScrollView>
    </Animated.View>
    {/* The cover moves inside the translating player, so both coordinates are local. */}
    {transfer && <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
      style={{position:'absolute',top:centerY-diameter/2,left:(fullWidth-diameter)/2,width:diameter,height:diameter,
        borderRadius:diameter/2,overflow:'hidden',
        opacity:flight.visible,
        transform:[{translateX:flight.x},{translateY:flight.y},{scale:flight.scale},{rotate:flight.rotation}]}}>
      <Art size={diameter} url={song.pic}/>
    </Animated.View>}
    {destination<fullHeight && <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{
      position:'absolute',left:control.inset,right:control.inset,top:0,height:miniHeight,paddingVertical:7,flexDirection:'row',alignItems:'center',
      opacity:offset.interpolate({inputRange:[0,0.70,0.96,1],outputRange:[0,0,1,1]}),
    }}><MiniContent openPlayer={close}/></Animated.View>}
    </Animated.View>
  </View>
}
