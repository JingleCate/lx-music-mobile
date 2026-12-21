import { useCoverTransition } from './CoverTransition'
import { LibraryFocus } from './LibraryFocus'
import { Page, RetainedPage, TabScene } from './Entrance'
import PromptHost from './PromptHost'
import Collection from './Collection'
import { useMyList } from '@/store/list/hook'
import { SongMenuHost } from './SongMenu'
import { memo, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { type LayoutRectangle, View, BackHandler } from 'react-native'
import StatusBar from '@/components/common/StatusBar'
import { useTheme } from '@/store/theme/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import settingState from '@/store/setting/state'
import BottomBar from './BottomBar'
import { canvas } from './design'
import { playSelection, replay } from './playback'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { getListMusics } from '@/core/list'
import { useNotice } from './notice'
import { useLibraryValue, useHistory, type Entry } from './library'
import { ListStatus } from './Controls'
import ListenPage from './Listen'
import type { Category } from './Search'

const Listen=memo(ListenPage)

const Preferences = lazy(() => import('./Preferences'))
const Discover = lazy(() => import('./Discover'))
const Search = lazy(() => import('./Search'))
type Song = LX.Music.MusicInfo
let playerModule:Promise<typeof import('./Player')>|undefined
const loadPlayer=()=>playerModule ??= import('./Player').catch(error=>{playerModule=undefined;throw error})
const Player = lazy(loadPlayer)
// Isolate player visibility and dock measurement from the retained tab trees.
function PlayerDock({tab,go}:{tab:number,go:(tab:number)=>void}) {
  const [full, showPlayer]=useState(()=>settingState.setting['player.startupPushPlayDetailScreen'])
  const flowClock=useRef({phase:0,generation:0}).current
  const [dock, measure]=useState<LayoutRectangle>()
  const openPlayer=useMemo(()=>()=>showPlayer(true),[])
  // Warm the lazy module after a real mini player is laid out, outside the tap.
  const mini=!!dock && dock.height>90
  useEffect(()=>{
    if(!mini || full)return
    const timer=setTimeout(()=>{void loadPlayer().catch(()=>{})},120)
    return ()=>clearTimeout(timer)
  },[mini,full])
  const dismiss=useMemo(()=>()=>showPlayer(false),[])
  return <>
    <BottomBar tab={tab} go={go} openPlayer={openPlayer} measure={measure}/>
    {full && <Suspense fallback={null}><Player clock={flowClock} componentId="" dock={dock} dismiss={dismiss}/></Suspense>}
  </>
}

export default function Shell() {
  const toast = useNotice()
  useHistory()
  const theme = useTheme()
  const top = useStatusbarHeight()
  const history = useLibraryValue('recent')
  const notify = useRef(toast)
  notify.current = toast
  const [tab, changeTab] = useState(0)
  const [list, select] = useState('')
  const transfer=useCoverTransition(!!list,tab===0)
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
    if (!list || list === 'recent') {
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
  }, [list])
  const go = (i: number) => {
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
  const title = list==='recent'?'最近播放':list==='love'?'喜欢的歌':lists.find(l=>l.id===list)?.name ?? '歌单'
  return <View style={{ flex: 1, paddingTop: top, backgroundColor: canvas(theme.isDark) }}>
    <StatusBar />
    <PromptHost />
    <SongMenuHost>
    <Suspense fallback={<View style={{flex:1}}><ListStatus busy icon="music" message="加载中" /></View>}>
    <View style={{flex:1}}>
    <TabScene active={tab===2} keep={visited===source}>
      <LibraryFocus.Provider value={tab===2}>{library}</LibraryFocus.Provider>
    </TabScene>
    <TabScene active={tab===1} keep>
      <LibraryFocus.Provider value={tab===1}>
      <Search key={source} query={query} type={type} source={source} kind={kind} classify={classify}/>
      </LibraryFocus.Provider>
    </TabScene>
    <TabScene active={tab===3} keep>
      <Preferences active={tab===3}/>
    </TabScene>
    <TabScene active={tab===0} keep>
      <Page shared={transfer.shared} depth={list?1:0}>
        <RetainedPage hidden={!!list} opacity={transfer.home}><LibraryFocus.Provider value={tab===0 && !list}><Listen capture={transfer.capture} recent={historySongs.length} recentPic={historySongs[0]?.song?.meta.picUrl} select={select}/></LibraryFocus.Provider></RetainedPage>
        {!!list && <RetainedPage hidden={false} opacity={transfer.reveal}><Collection<Song|Entry> heroOpacity={transfer.hero} trackScroll={transfer.trackScroll} key={list} listId={list} info={{id:list,name:title,img:transfer.thumbnail || undefined}} tracks={data} play={(item,batch)=>{void play(item,batch)}} back={()=>select('')} empty={()=>go(1)}/></RetainedPage>}
      </Page>
      {transfer.anchor}{transfer.overlay}
    </TabScene>
    </View>
    </Suspense>
    </SongMenuHost>
    <PlayerDock tab={tab} go={go}/>
  </View>
}
