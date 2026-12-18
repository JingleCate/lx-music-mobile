import { usePlaying } from './usePlaying'
import SongRow from './SongRow'
import { SongMenuHost } from './SongMenu'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { View, FlatList, BackHandler } from 'react-native'
import StatusBar from '@/components/common/StatusBar'
import { useTheme } from '@/store/theme/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import common from '@/store/common/state'
import { navigations } from '@/navigation'
import BottomBar from './BottomBar'
import { space } from './design'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { playSelection, replay, togglePlay } from './playback'
import { getListMusics } from '@/core/list'
import { useNotice } from './notice'
import { useLibraryValue, useHistory, type Entry } from './library'
import { ListStatus } from './Controls'
import Listen from './Listen'
import type { Category, platforms } from './Search'

const Preferences = lazy(() => import('./Preferences'))
const Discover = lazy(() => import('./Discover'))
const Search = lazy(() => import('./Search'))
type Song = LX.Music.MusicInfo
const openPlayer = () => navigations.pushPlayDetailScreen(common.componentIds.home!)
export default function Shell() {
  const toast = useNotice()
  useHistory()
  const theme = useTheme()
  const top = useStatusbarHeight()
  const music = usePlayerMusicInfo()
  const playing = usePlaying()
  const history = useLibraryValue('recent')
  const notify = useRef(toast)
  notify.current = toast
  const [tab, changeTab] = useState(0)
  const [list, select] = useState('recent')
  const [songs, setSongs] = useState<Song[]>([])
  const [query, type] = useState('')
  const [source, choose] = useState<typeof platforms[number][0]>('all')
  const [kind, classify] = useState<Category>('歌曲')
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
    if (tab !== 0 || list === 'recent') {
      setSongs(previous => previous.length ? [] : previous)
      return
    }
    let revision = 0
    const refresh = (ids?: string[]) => {
      if (ids && !ids.includes(list)) return
      const token = ++revision
      void getListMusics(list).then(data => {
        if (revision === token) setSongs([...data])
      }).catch(() => { if (revision === token) notify.current('无法读取歌单') })
    }
    refresh()
    global.app_event.on('myListMusicUpdate', refresh)
    return () => { revision++; global.app_event.off('myListMusicUpdate', refresh) }
  }, [tab, list])
  const go = (i: number) => {
    ref.current?.scrollToOffset({ offset: 0, animated: false })
    changeTab(i)
  }
  const play = async(item: Song | Entry) => {
    if ('list' in item) return replay(item)
    return playSelection(list, item.id)
  }
  const historySongs = useMemo(() => {
    const seen = new Set<string>()
    return history.filter(item => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
  }, [history])
  const recent = useMemo(() => historySongs.slice(0, 12), [historySongs])
  const data = tab !== 0 ? [] : list === 'recent' ? historySongs : songs
  const toggle = () => { if (music.id) togglePlay(); else if (recent.length) void replay(recent[0]); else go(1) }
  const header = tab === 0 ? <Listen list={list} select={id => { if (id !== list) { setSongs([]); select(id) } }}
    recent={recent} openPlayer={openPlayer} toggle={toggle} /> : <Preferences />
  return <View style={{ flex: 1, paddingTop: top, backgroundColor: theme.isDark ? '#09090b' : '#f6f6f7' }}>
    <StatusBar />
    <SongMenuHost>
    <Suspense fallback={<View style={{flex:1}}><ListStatus busy icon="music" message="加载中" /></View>}>
    {tab === 2 ? <Discover /> : tab === 1 ? <Search query={query} type={type} source={source} choose={choose} kind={kind} classify={classify} /> : <FlatList<Song | Entry> windowSize={7} maxToRenderPerBatch={8} keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} ref={ref} data={data} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.page }} ListHeaderComponent={header}
      keyExtractor={(item, i) => item.id + '-' + i} ListEmptyComponent={tab >= 2 ? null :
        <ListStatus icon={list === 'recent' ? 'clock' : list === 'love' ? 'heart' : 'music'}
          message={list === 'recent' ? '暂无播放记录' : list === 'love' ? '暂无喜欢的歌曲' : '歌单暂无歌曲'}
          action="搜索歌曲" onPress={() => go(1)} />}
      renderItem={({ item }) => <SongRow item={item} active={music.id === item.id} playing={playing} onPlay={() => { void play(item) }} />} />}
    </Suspense>
    </SongMenuHost>
    <BottomBar tab={tab} go={go} openPlayer={openPlayer} />
  </View>
}
