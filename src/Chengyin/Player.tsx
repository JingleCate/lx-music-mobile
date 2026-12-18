import { lyricIndex } from './logic'
import { usePlaying } from './usePlaying'
import Debug from './Debug'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useCallback, useEffect, useRef, useMemo, useState } from 'react'
import { Animated, Easing, AppState, View, NativeModules, findNodeHandle, Pressable, useWindowDimensions, ScrollView } from 'react-native'
import Glyph from './Glyph'
import PagerView from 'react-native-pager-view'
import Slider from '@react-native-community/slider'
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

export default function Player({ componentId }: { componentId: string }) {
  const toast = useNotice()
  const song = usePlayerMusicInfo()
  const tint = useLibraryValue('tint')
  const motion = useLibraryValue('motion')
  const artwork = useRef<View>(null)
  const [loaded, ready] = useState<string | null | undefined>()
  const onArtworkReady = useCallback(() => ready(song.pic), [song.pic])
  const [color, setColor] = useState<string | null>(null)
  useEffect(() => {
    setColor(null)
    if (!tint || !song.pic || loaded !== song.pic || !NativeModules.ChengyinArtwork) return
    let live = true
    const timer = setTimeout(() => {
      const tag = findNodeHandle(artwork.current)
      if (tag) void NativeModules.ChengyinArtwork.sample(tag).then((value: string | null) => {
        if (live) setColor(value)
      }).catch(() => {})
    }, 360)
    return () => { live = false; clearTimeout(timer) }
  }, [tint, song.pic, loaded])
  const glow = useRef(new Animated.Value(0)).current
  useEffect(() => {
    glow.setValue(0)
    const fade = Animated.timing(glow, { toValue: 1, duration: motion ? 520 : 0, easing: Easing.out(Easing.quad), useNativeDriver: true })
    fade.start()
    return () => fade.stop()
  }, [color, motion, glow])
  const playing = usePlaying()
  const status = useStatusText()
  const p = useProgress()
  const t = useTheme()
  const top = useStatusbarHeight()
  const { width, height } = useWindowDimensions()
  const landscape = width >= 600 && width > height
  const { offset, close, handlers } = useDismiss(componentId, height, motion)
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
  const arm = useRef(new Animated.Value(playing ? 1 : 0)).current
  const swipe = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const movement = Animated.timing(arm, { toValue: playing ? 1 : 0, duration: motion ? 380 : 0, easing: Easing.inOut(Easing.cubic), useNativeDriver: true })
    movement.start()
    return () => movement.stop()
  }, [arm, motion, playing])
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
  const between = { ...row, justifyContent: 'space-between' as const }
  return <Animated.View style={{ flex: 1, transform: [{ translateY: offset }] }}>
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: top, paddingBottom: small ? 6 : 16, backgroundColor: t['c-content-background'] }}>
    <Animated.View pointerEvents="none" style={{position:'absolute',top:0,bottom:0,left:0,right:0,opacity:glow}}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color || t['c-primary'], opacity: t.isDark ? 0.14 : 0.17 }} />
      {Array.from({length: 6}, (_, i) => {
        const radius = width * (0.32 + i * 0.1)
        return <View key={i} style={{ position:'absolute', left:width/2-radius, top: top+size*0.58-radius, width:radius*2, height:radius*2, borderRadius:radius, backgroundColor:color || t['c-primary'], opacity:0.025 }} />
      })}
    </Animated.View>
    <View pointerEvents="none" style={{ position: 'absolute', top: -width * 0.48, left: -width * 0.35, width: width * 1.32, height: width * 1.32, borderRadius: width, backgroundColor: color || t['c-primary'], opacity: 0.055 }} />
    <View {...handlers} style={[between, { paddingHorizontal: 12 }]}>
      <Action icon="chevron-down" title="返回" press={close} />
      <View accessible accessibilityLabel={page ? '歌词' : '封面'} style={{ width: 29, height: 5, borderRadius: 3, backgroundColor: t['c-border-background'] }}>
        <Animated.View style={{ width: 15, height: 5, borderRadius: 3, backgroundColor: t['c-font'], opacity: 0.72, transform: [{ translateX: motion ? Animated.multiply(swipe, 14) : page * 14 }] }} />
      </View><Debug compact />
    </View>
    <View style={{ flex: 1, flexDirection: landscape ? 'row' : 'column', alignItems: 'stretch' }}>
    <PagerView onPageScroll={e => swipe.setValue(e.nativeEvent.position + e.nativeEvent.offset)} onPageSelected={e => setPage(e.nativeEvent.position)} style={{ flex: 1, minHeight: size + 12 }}>
      <View {...handlers} key="cover" collapsable={false} style={{ justifyContent: 'center', alignItems: 'center' }}><View style={{ width: size, height: size * 0.94, borderRadius: size * 0.1, backgroundColor: t.isDark ? '#27272a' : '#fafafa', alignItems: 'center', justifyContent: 'center', elevation: 8 }}>
          <View style={{ width: size * 0.79, height: size * 0.79, borderRadius: size, backgroundColor: color || t['c-primary-alpha-800'], borderWidth: 2, borderColor: '#0001', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{position:'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius:size, backgroundColor: t.isDark ? '#11182766' : '#ffffff66', borderColor:'#ffffff55', borderWidth: 3}} />
            <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}><View ref={artwork} collapsable={false} style={{ borderRadius: size, overflow: 'hidden' }}><Art onReady={onArtworkReady} size={size * 0.55} url={song.pic} /></View></Animated.View>
          </View>
          <Animated.View style={{ position: 'absolute', top: 0, right: size * 0.09, transform: [{translateY: -size * 0.29 + 29}, {rotate: arm.interpolate({inputRange: [0,1], outputRange: ['-3deg','11deg']})}, {translateY: size * 0.29 - 29}], height: size * 0.58, width: 5, backgroundColor: '#a1a1aa', borderRadius: 4, elevation: 5 }}>
            <View style={{ position: 'absolute', top: 16, left: -11, height: 27, width: 27, borderRadius: 14, borderWidth: 6, borderColor: '#dedee3', backgroundColor: '#fafafa', elevation: 4 }} />
            <View style={{ position: 'absolute', bottom: -size*0.145, right: size*0.045, width: 6, height: size*0.17, backgroundColor: '#a1a1aa', transform: [{ rotate: '32deg' }] }}><View style={{ position: 'absolute', bottom: -4, left: -4, width: 14, height: 26, backgroundColor: '#e4e4e7', borderRadius: 6, elevation: 3 }} /></View>
          </Animated.View>
        </View></View>
      <View key="lyrics" collapsable={false} style={{ flex: 1, paddingHorizontal: 14 }}>
        {song.lrc || song.lxlrc ? <Lyrics /> : <View style={{flex:1,alignItems:'center',justifyContent:'center'}}><Label muted>暂无歌词</Label></View>}
      </View>
    </PagerView>
    <View style={{ flex: landscape ? 1 : undefined, justifyContent: 'center', paddingHorizontal: inset, gap: small ? 2 : 5 }}>
      <View style={between}><View style={{ flex: 1, gap: 5 }}>
        <Label size={small ? 22 : 26} bold>{song.name}</Label>
        <Label muted size={13}>{[song.singer, song.album].filter(Boolean).join(' · ')}</Label>
      </View><Action title={liked ? '取消喜欢' : '喜欢'} active={liked} icon="heart" press={liked ? uncollectMusic : collectMusic} /></View>
      <View style={between}><View style={{ flex: 1 }}><Label muted size={14}>{seek === null && !playing && status ? status : !page ? lines[index]?.text : ''}</Label></View><Sleep compact /></View>
      <Slider accessibilityLabel="播放进度" style={{ marginHorizontal: -14, height: 44 }} maximumTrackTintColor={t['c-border-background']} minimumTrackTintColor={t['c-primary']} thumbTintColor={t['c-primary']} disabled={!p.maxPlayTime} maximumValue={p.maxPlayTime || 1} value={seek ?? p.nowPlayTime} onSlidingStart={preview} onValueChange={value => preview(current => current === null ? null : value)} onSlidingComplete={v => { void seekTo(v).catch(() => toast('无法跳转')); preview(null) }} />
      <View style={between}><Label muted active={seek !== null} size={12}>{seek === null ? p.nowPlayTimeStr : Math.floor(seek / 60) + ':' + String(Math.floor(seek % 60)).padStart(2, '0')}</Label><Label muted size={12}>{p.maxPlayTimeStr}</Label></View>
      <View style={[between,{ marginBottom: small ? 4 : 14 }]}>
        <Action title="播放模式" icon={mode === 'random' ? 'shuffle' : 'repeat'} active={mode === 'singleLoop'} press={cycle} />
        <Action title="上一首" icon="skip-back" press={() => { void playPrev() }} />
        <Pressable accessibilityRole="button" accessibilityLabel={playing ? '暂停' : '播放'} onPress={togglePlay} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.94 : 1 }], borderRadius: 32, borderWidth: 2, borderColor: t['c-font'], width: 62, height: 62, alignItems: 'center', justifyContent: 'center' })}><Glyph name={playing ? "pause" : "play"} color={t['c-font']} size={26} /></Pressable>
        <Action title="下一首" icon="skip-forward" press={() => { void playNext() }} />
        <QueueButton compact />
      </View>
    </View>
    </View>
    </ScrollView>
  </Animated.View>
}
