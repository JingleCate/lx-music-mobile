import { LibraryFocus } from './LibraryFocus'
import { dockOverlap } from './design'
import { Page, TabScene } from './Entrance'
import PromptHost from './PromptHost'
import Collection from './Collection'
import { useMyList } from '@/store/list/hook'
import { SongMenuHost } from './SongMenu'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { type LayoutRectangle, View, FlatList, BackHandler } from 'react-native'
import StatusBar from '@/components/common/StatusBar'
import { useTheme } from '@/store/theme/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import settingState from '@/store/setting/state'
import BottomBar from './BottomBar'
import { space, canvas } from './design'
import { playSelection, replay } from './playback'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { getListMusics } from '@/core/list'
import { useNotice } from './notice'
import { useLibraryValue, useHistory, type Entry } from './library'
import { ListStatus } from './Controls'
import Listen from './Listen'
import type { Category } from './Search'

const Preferences = lazy(() => import('./Preferences'))
const Discover = lazy(() => import('./Discover'))
const Search = lazy(() => import('./Search'))
type Song = LX.Music.MusicInfo
const Player = lazy(()=>import('./Player'))
export default function Shell() {
  const [full, showPlayer]=useState(()=>settingState.setting['player.startupPushPlayDetailScreen'])
  const [dock, measure]=useState<LayoutRectangle>()
  const openPlayer=()=>showPlayer(true)
  const dismiss=useMemo(()=>()=>showPlayer(false),[])
  const toast = useNotice()
  useHistory()
  const theme = useTheme()
  const top = useStatusbarHeight()
  const history = useLibraryValue('recent')
  const notify = useRef(toast)
  notify.current = toast
  const [tab, changeTab] = useState(0)
  const [list, select] = useState('')
  const lists = useMyList()
  const [songs, setSongs] = useState<Song[]>([])
  const [query, type] = useState('')
  const source = useLibraryValue('platform')
  const [visited,rememberLibrary]=useState<string>()
  useEffect(()=>{if(tab===2)rememberLibrary(source)},[tab,source])
  const library=useMemo(()=><Discover key={source}/>,[source])
  const route=useRef({tab,list})
  route.current={tab,list}
  const [kind, classify] = useState<Category>('歌曲')
  const ref = useRef<FlatList<Song | Entry>>(null)
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      const {tab,list}=route.current
      if (!tab && list) { select(''); return true }
      if (!tab) return false
      changeTab(0)
      return true
    })
    return () => back.remove()
  }, [])
  useEffect(() => {
    if (tab !== 0 || !list || list === 'recent') {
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
    if(i===3 && tab===3)ref.current?.scrollToOffset({ offset: 0, animated: false })
    if (i===0 && tab===0) select('')
    changeTab(i)
  }
  const play = async(item: Song | Entry,batch?:(Song|Entry)[]) => {
    if (batch && 'list' in item) {
      const sources = new Map<string,Promise<Song[]>>()
      const ordered=[item,...batch.filter(v=>v.id!==item.id)]
      const items:LX.Player.TempPlayListItem[]=[]
      try {
        for (const v of ordered) {
          if (!('list' in v)) continue
          if (!v.song && !sources.has(v.list)) sources.set(v.list,getListMusics(v.list))
          const track=v.song??(await sources.get(v.list))?.find(s=>s.id===v.id)
          if(track) items.push({listId:v.list,musicInfo:track})
        }
        if(!items.length) return toast('原歌单中已找不到歌曲')
        const first=ordered.find(v=>v.id===items[0].musicInfo.id)
        if(first && 'list' in first) await replay(first)
        if(items.length>1) addTempPlayList(items.slice(1))
      } catch {toast('无法读取最近播放')}
      return
    }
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
  const data = list === 'recent' ? historySongs : songs
  const title = list==='recent'?'最近播放':list==='love'?'喜欢的歌':list==='default'?'默认歌单':lists.find(l=>l.id===list)?.name ?? '歌单'
  return <View style={{ flex: 1, paddingTop: top, backgroundColor: canvas(theme.isDark) }}>
    <StatusBar />
    <PromptHost />
    <SongMenuHost>
    <Suspense fallback={<View style={{flex:1}}><ListStatus busy icon="music" message="加载中" /></View>}>
    <View style={{flex:1}}>
    <TabScene active={tab===2} keep={visited===source}>
      <LibraryFocus.Provider value={tab===2}>{library}</LibraryFocus.Provider>
    </TabScene>
    <TabScene active={tab===1}>
      <Search query={query} type={type} source={source} kind={kind} classify={classify}/>
    </TabScene>
    <TabScene active={tab===3}>
      <FlatList ref={ref} data={[]} renderItem={()=>null} contentContainerStyle={{padding:space.page,paddingBottom:space.page+dockOverlap}} ListHeaderComponent={<Preferences scrollTop={()=>ref.current?.scrollToOffset({offset:0,animated:false})}/>}/>
    </TabScene>
    <TabScene active={tab===0}>
      <Page depth={list?1:0}>
        <View style={{flex:1,display:list?'none':'flex'}}><Listen recent={historySongs.length} select={id=>{setSongs([]);select(id)}}/></View>
        {!!list && <Collection<Song|Entry> key={list} listId={list} info={{id:list,name:title}} tracks={data} play={(item,batch)=>{void play(item,batch)}} back={()=>select('')} empty={()=>go(1)}/>}
      </Page>
    </TabScene>
    </View>
    </Suspense>
    </SongMenuHost>
    <BottomBar tab={tab} go={go} openPlayer={openPlayer} measure={measure}/>
    {full && <Suspense fallback={null}><Player componentId="" dock={dock} dismiss={dismiss}/></Suspense>}
  </View>
}
