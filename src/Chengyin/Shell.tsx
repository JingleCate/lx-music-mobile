import { useEffect, useRef, useState } from 'react'
import { View, TextInput, Pressable, FlatList, BackHandler } from 'react-native'
import Feather from 'react-native-vector-icons/Feather'
import StatusBar from '@/components/common/StatusBar'
import { useTheme } from '@/store/theme/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import common from '@/store/common/state'
import { navigations } from '@/navigation'
import { useKeyboard } from '@/utils/hooks'
import { useMyList } from '@/store/list/hook'
import { usePlayerMusicInfo, useIsPlay, useStatusText } from '@/store/player/hook'
import { playListById, togglePlay } from '@/core/player/player'
import { getListMusics, setTempList } from '@/core/list'
import { search } from '@/core/search/music'
import { toast } from '@/utils/tools'
import { useLibrary, useHistory, rank, type Entry } from './library'
import { Label, Art, row, Action } from './Controls'
import Preferences from './Preferences'
import QueueButton from './QueueButton'

const tabs = [['home','聆听'],['search','搜索'],['book-open','音乐库'],['sliders','设置']]
const platforms = [['all','全部'],['kw','酷我'],['kg','酷狗'],['tx','企鹅'],['wy','网易'],['mg','咪咕']] as const
type Song = LX.Music.MusicInfo
const openPlayer = () => navigations.pushPlayDetailScreen(common.componentIds.home!)
async function replay(item: Entry) {
  try {
    if (item.song) await setTempList('recent', [item.song])
    if (!(await getListMusics(item.list)).some(s => s.id === item.id)) return toast('歌曲已从列表移除')
    await playListById(item.list, item.id)
  } catch { toast('暂时无法播放') }
}

export default function Shell() {
  useHistory()
  const theme = useTheme()
  const top = useStatusbarHeight()
  const { keyboardShown } = useKeyboard()
  const music = usePlayerMusicInfo()
  const playing = useIsPlay()
  const status = useStatusText()
  const lists = useMyList()
  const prefs = useLibrary()
  const { recent } = rank([], prefs)
  const [tab, changeTab] = useState(0)
  const [list, select] = useState('love')
  const [songs, setSongs] = useState<Song[]>([])
  const [results, setResults] = useState<LX.Music.MusicInfoOnline[]>([])
  const [query, type] = useState('')
  const [source, choose] = useState<typeof platforms[number][0]>('all')
  const [hint, setHint] = useState('')
  const ref = useRef<FlatList<Song | Entry>>(null)
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!tab) return false
      changeTab(0)
      return true
    })
    return () => back.remove()
  }, [tab])
  useEffect(() => {
    if (tab !== 2 || list === 'recent') return
    let live = true
    const refresh = () => { void getListMusics(list).then(data => { if (live) setSongs([...data]) }).catch(() => toast('无法读取歌单')) }
    refresh()
    global.app_event.on('myListMusicUpdate', refresh)
    return () => { live = false; global.app_event.off('myListMusicUpdate', refresh) }
  }, [tab, list])
  useEffect(() => {
    let live = true
    setResults([])
    setHint('')
    if (!query.trim()) return
    setHint('搜索中…')
    const timer = setTimeout(() => {
      void search(query.trim(), 1, source).then(data => {
        if (!live) return
        setResults([...data])
        setHint(data.length ? '' : '未找到歌曲')
      }).catch(() => { if (live) setHint('搜索失败，请检查网络或更换平台') })
    }, 350)
    return () => { live = false; clearTimeout(timer) }
  }, [source, query])
  const go = (i: number) => {
    ref.current?.scrollToOffset({ offset: 0, animated: false })
    changeTab(i)
  }
  const play = async(item: Song | Entry) => {
    if ('list' in item) return replay(item)
    try {
      if (tab === 1) await setTempList('search:' + query, results)
      await playListById(tab === 1 ? 'temp' : list, item.id)
    } catch { toast('播放失败，请检查音源') }
  }
  const data = tab === 0 ? recent.slice(0, 5) : tab === 1 ? results : tab === 2 ? list === 'recent' ? Array.from(new Map(prefs.recent.map(e => [e.id, e])).values()) : songs : []
  const between = { ...row, justifyContent: 'space-between' as const }
  const surface = theme.isDark ? '#18181b' : '#fff'
  const heading = (name: string) => <View style={[between, { marginTop: 20, marginBottom: 9 }]}>
    <Label size={19} bold>{name}</Label>
    {!tab && recent.length > 0 && <Pressable onPress={() => { select('recent'); go(2) }}><Label muted size={14}>查看全部</Label></Pressable>}
  </View>
  const toggle = () => { if (music.id) togglePlay(); else if (recent.length) void replay(recent[0]); else go(1) }
  const header = tab === 0 ? <>
    <Pressable onPress={() => { if (music.id) openPlayer(); else toggle() }}>
      <Art wide url={music.pic} />
      <View style={[between, { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 18, backgroundColor: 'rgba(0,0,0,0.42)', borderBottomLeftRadius: 22, borderBottomRightRadius: 22 }]}>
        <View style={{ flex: 1, gap: 5 }}>
          <Label white size={25} bold>{music.name || recent[0]?.name || '搜索歌曲'}</Label>
          {!!(music.singer || recent[0]?.singer) && <Label white size={13}>{music.singer || recent[0]?.singer}</Label>}
        </View>
        <View style={{ borderRadius: 30, backgroundColor: surface }}><Action icon={playing ? 'pause' : music.id || recent.length ? 'play' : 'search'} title={playing ? '暂停' : '播放'} press={toggle} active /></View>
      </View>
    </Pressable>
    {heading('最近播放')}
  </> : tab === 1 ? <>
    <View style={[row, { width: '100%', borderRadius: 15, backgroundColor: surface, paddingHorizontal: 12 }]}>
      <Feather name="search" size={19} color={theme['c-font-label']} />
      <TextInput value={query} onChangeText={type} placeholder="搜索歌曲、歌手或专辑" placeholderTextColor={theme['c-font-label']} returnKeyType="search" style={{ flex: 1, height: 48, color: theme['c-font'], paddingHorizontal: 10 }} />
      {!!query && <Action title="清空" icon="x" press={() => type('')} />}
    </View>
    <View style={[between, { flexWrap: 'wrap' }]}>{platforms.map(([id, name]) => <Pressable style={{ paddingVertical: 14 }} key={id} onPress={() => choose(id)}><Label size={13} muted active={source === id}>{name}</Label></Pressable>)}</View>
    {!!query && heading('搜索结果')}
  </> : tab === 2 ? <>
    <View style={[row, { gap: 10 }]}>
      <Pressable onPress={() => { if (list !== 'love') { setSongs([]); select('love') } }} style={{ flex: 1, padding: 18, borderRadius: 18, backgroundColor: surface }}>
        <Feather name="heart" size={23} color={theme['c-primary']} /><View style={{ height: 12 }} /><Label bold>我喜欢的音乐</Label>
      </Pressable>
      <View style={{ flex: 1, borderRadius: 18, backgroundColor: surface }}><QueueButton card /></View>
    </View>
    <View style={[row, { flexWrap: 'wrap', gap: 16, paddingTop: 20 }]}>
      {[{ id: 'recent', name: '最近播放' }, ...lists.filter(l => l.id !== 'love')].map(l => <Pressable key={l.id} onPress={() => { if (list !== l.id) { setSongs([]); select(l.id) } }}><Label active={l.id === list} muted>{l.name}</Label></Pressable>)}
    </View>
    {heading(list === 'recent' ? '最近播放' : list === 'love' ? '我喜欢的音乐' : lists.find(l => l.id === list)?.name || '歌曲')}
  </> : <Preferences />
  return <View style={{ flex: 1, paddingTop: top, backgroundColor: theme.isDark ? '#09090b' : '#f6f6f7' }}>
    <StatusBar />
    <FlatList<Song | Entry> ref={ref} data={data} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20 }} ListHeaderComponent={header}
      keyExtractor={(item, i) => item.id + i} ListEmptyComponent={tab === 3 ? null : <Label muted>{tab === 1 ? hint : tab === 0 ? '暂无播放记录' : '暂无歌曲'}</Label>}
      renderItem={({ item }) => {
        const song = 'list' in item ? item.song : item
        return <Pressable style={[row, { gap: 11, minHeight: 64, borderBottomWidth: 0.5, borderColor: theme['c-border-background'] }]} onPress={() => { void play(item) }}>
          <Art size={46} url={song?.meta.picUrl} />
          <View style={{ flex: 1, gap: 4 }}><Label bold active={music.id === item.id}>{item.name}</Label>
            <Label muted size={12}>{[item.singer, prefs.album !== false && song?.meta.albumName].filter(Boolean).join(' · ')}</Label>
          </View>
          {prefs.duration !== false && <Label size={12} muted>{song?.interval}</Label>}
        </Pressable>
      }} />
    {!keyboardShown && <>
      {tab !== 3 && !!music.id && <View style={[row, { marginHorizontal: 12, backgroundColor: surface, padding: 7, borderRadius: 18 }]}>
        <Pressable onPress={openPlayer} style={[row, { flex: 1, gap: 10 }]}><Art url={music.pic} /><View style={{ flex: 1, gap: 4 }}><Label bold>{music.name}</Label><Label size={12} muted>{!playing && status ? status : music.singer}</Label></View></Pressable>
        <Action icon={playing ? 'pause' : 'play'} title={playing ? '暂停' : '播放'} press={toggle} /><QueueButton compact />
      </View>}
      <View style={row}>{tabs.map(([icon, name], i) => <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: i === tab }} style={{ flex: 1, alignItems: 'center', gap: 5, paddingVertical: 11 }} onPress={() => go(i)}>
        <Feather name={icon} size={21} color={theme[i === tab ? 'c-primary-font-active' : 'c-font-label']} /><Label muted active={i === tab} size={11}>{name}</Label>
      </Pressable>)}</View>
    </>}
  </View>
}
