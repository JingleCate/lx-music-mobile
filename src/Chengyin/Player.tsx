import { useEffect, useRef, useMemo, useState } from 'react'
import { View, NativeModules, findNodeHandle, Pressable, useWindowDimensions, ScrollView } from 'react-native'
import Feather from 'react-native-vector-icons/Feather'
import PagerView from 'react-native-pager-view'
import Slider from '@react-native-community/slider'
import { pop } from '@/navigation'
import { useTheme } from '@/store/theme/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import { useProgress, useIsPlay, usePlayerMusicInfo, useStatusText } from '@/store/player/hook'
import { togglePlay, playPrev, playNext, collectMusic, uncollectMusic } from '@/core/player/player'
import { getListMusics } from '@/core/list'
import { setCurrentTime } from '@/plugins/player/utils'
import { Art, Label, Action, row, Sleep } from './Controls'
import QueueButton from './QueueButton'
import { useLibrary } from './library'
import Words from './Words'
import { toast } from '@/utils/tools'

export default function Player({ componentId }: { componentId: string }) {
  const song = usePlayerMusicInfo()
  const { tint } = useLibrary()
  const artwork = useRef<View>(null)
  const [loaded, ready] = useState<string | null | undefined>()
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
  const playing = useIsPlay()
  const status = useStatusText()
  const p = useProgress()
  const t = useTheme()
  const top = useStatusbarHeight()
  const { width, height } = useWindowDimensions()
  const size = Math.max(120, Math.min(width - 84, height - top - 360, 430))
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
  const next = lines.findIndex(line => line.time > p.nowPlayTime * 1000)
  const index = Math.max(0, (next < 0 ? lines.length : next) - 1)
  const between = { ...row, justifyContent: 'space-between' as const }
  return <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: top, paddingBottom: 16, backgroundColor: t['c-content-background'] }}>
    {color && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color, opacity: 0.12 }} />}
    <View style={[between, { paddingHorizontal: 12 }]}>
      <Action icon="chevron-left" title="返回" press={() => { void pop(componentId) }} />
      <Label bold>正在播放</Label><View style={{ width: 44 }} />
    </View>
    <PagerView style={{ flex: 1, minHeight: size + 18 }}>
      <View key="cover" collapsable={false} style={{ justifyContent: 'center', alignItems: 'center' }}><View ref={artwork} collapsable={false}><Art onReady={() => ready(song.pic)} size={size} url={song.pic} /></View></View>
      <View key="lyrics" collapsable={false} style={{ justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20, gap: 24 }}>
        {lines.length ? [-1, 0, 1].map(offset => {
          const line = lines[index + offset]
          return <Label key={offset} muted active={!offset} bold={!offset} size={offset ? 17 : 22}>{line ? offset ? line.text : <Words {...line} /> : ' '}</Label>
        }) : <Label muted>暂无歌词</Label>}
      </View>
    </PagerView>
    <View style={{ paddingHorizontal: 26, gap: 8 }}>
      <View style={between}><View style={{ flex: 1, gap: 5 }}>
        <Label size={22} bold>{song.name}</Label>
        <Label muted size={13}>{!playing && status ? status : [song.singer, song.album].filter(Boolean).join(' · ')}</Label>
      </View><Action title={liked ? '取消喜欢' : '喜欢'} active={liked} icon="heart" press={liked ? uncollectMusic : collectMusic} /></View>
      <Slider accessibilityLabel="播放进度" style={{ marginHorizontal: -14, height: 30 }} minimumTrackTintColor={t['c-primary']} thumbTintColor={t['c-primary']} maximumValue={p.maxPlayTime || 1} value={p.nowPlayTime} onSlidingComplete={v => { void setCurrentTime(v).catch(() => toast('无法跳转')) }} />
      <View style={between}><Label muted size={11}>{p.nowPlayTimeStr}</Label><Label muted size={11}>{p.maxPlayTimeStr}</Label></View>
      <View style={[row, { justifyContent: 'center', gap: 28 }]}>
        <Action title="上一首" icon="skip-back" press={() => { void playPrev() }} />
        <Pressable accessibilityLabel={playing ? '暂停' : '播放'} onPress={togglePlay} style={{ borderRadius: 32, backgroundColor: t['c-primary'], width: 62, height: 62, alignItems: 'center', justifyContent: 'center' }}><Feather name={playing ? "pause" : "play"} color="#fff" size={23} /></Pressable>
        <Action title="下一首" icon="skip-forward" press={() => { void playNext() }} />
      </View>
      <View style={between}><Sleep /><QueueButton /></View>
    </View>
  </ScrollView>
}
