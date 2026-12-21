import { useCoverTone } from './coverTone'
import { useCoverTransition, type Capture } from './CoverTransition'
import { LibraryFocus } from './LibraryFocus'
import { Page, RetainedPage } from './Entrance'
import { Pulse } from './Motion'
import { dockOverlap } from './design'
import Glyph from './Glyph'
import { panel, space, textSize } from './design'
import { Wash } from './Surface'
import { catalog, due, lifetime } from './catalog'
import { type Animated, AppState, useWindowDimensions } from 'react-native'
import { bookmarkMatches } from './logic'
import { platforms } from './library'
import { Button } from './gluestack'
import Collection, { type Cover as Tile } from './Collection'
import { useLibraryValue, change } from './library'
import { memo, useCallback, useContext, useEffect, useState, useRef, useSyncExternalStore } from 'react'
import { ActivityIndicator, BackHandler, View, FlatList } from 'react-native'
import { getListDetailAll, getTags, getList, getSortList, getListDetail } from '@/core/songlist'
import { getListDetailAll as chartAll, getBoardsList, getListDetail as chart } from '@/core/leaderboard'
import { useTheme } from '@/store/theme/hook'
import { ArtworkRevision, ListStatus, Art, Label, Action, row } from './Controls'
import { playSelection } from './playback'

const BOARD_LIMIT=10

// Each card subscribes to its first exposure. Scrolling back through known
// cards must not rebuild the recommendation header or interrupt pending reads.
function boardExposure(){
  const visited=new Set<string>()
  const listeners=new Set<()=>void>()
  return {
    has:(id:string)=>visited.has(id),
    subscribe:(fn:()=>void)=>{
      listeners.add(fn)
      return ()=>{listeners.delete(fn)}
    },
    onChange:({viewableItems}:{viewableItems:{item:Tile}[]})=>{
      const before=visited.size
      for(const {item} of viewableItems)visited.add(item.id)
      if(visited.size!==before)listeners.forEach(fn=>fn())
    },
    prune:(boards:Tile[])=>{
      for(const id of visited)if(!boards.some(board=>board.id===id))visited.delete(id)
    },
  }
}

export default function Discover({ initial, back }: { initial?: Tile & { source: LX.OnlineSource }, back?: () => void }) {
  const focused=useContext(LibraryFocus)
  const [detail,select]=useState<Tile>()
  const transfer=useCoverTransition(!!detail,focused)
  if(initial)return <CatalogPage key={initial.source+initial.id} selected={initial} back={back}/>
  return <><Page shared={transfer.shared} depth={detail?1:0}>
    <RetainedPage hidden={!!detail} opacity={transfer.home}>
      <LibraryFocus.Provider value={focused && !detail}>
        <CatalogPage capture={transfer.capture} open={select}/>
      </LibraryFocus.Provider>
    </RetainedPage>
    {detail && <RetainedPage hidden={false} opacity={transfer.reveal}><CatalogPage heroOpacity={transfer.hero} trackScroll={transfer.trackScroll} key={detail.id} selected={detail} back={()=>select(undefined)}/></RetainedPage>}
  </Page>{transfer.anchor}{transfer.overlay}</>
}

function CatalogPage({selected,back,capture,trackScroll,heroOpacity,open=()=>{}}:{capture?:Capture,heroOpacity?:Animated.AnimatedInterpolation<number>,trackScroll?:(y:number)=>void,
  selected?:Tile & {source?:LX.OnlineSource},back?:()=>void,open?:(item:Tile)=>void
}){
  const t = useTheme()
  const {fontScale}=useWindowDimensions()
  const anchors=useRef(new Map<string,View>()).current
  const saved = useLibraryValue('saved') ?? []
  const [total, count] = useState(0)
  const [details, describe] = useState<Partial<Tile>>({})
  const [tag,choose]=useState('')
  const [tags,setTags]=useState<Array<{id:string,name:string}>>([])
  const [extra,append]=useState<Tile[]>([])
  const [lastPage,limit]=useState(1)
  const [cursor,advance]=useState(1)
  const [loadingMore,loading]=useState(false)
  const [retryMore,retry]=useState(false)
  const generation=useRef(0)
  const [expanded, expand] = useState(false)
  const preferred = useLibraryValue('platform')

  const [exposure]=useState(boardExposure)
  const platform = selected?.source ?? preferred
  const sort=()=>{const sorts=getSortList(platform);return (sorts.find(it=>it.tid==='recommend')??sorts[0]).id}
  const pages=(data:{maxPage:number,total:number,limit:number})=>data.maxPage || (data.limit>0?Math.ceil(data.total/data.limit):1)
  useEffect(()=>{
    if(!expanded || !getTags)return
    let live=true
    void getTags(platform).then(data=>{
      if(live)setTags([...new Map([...(data.hotTag??[]),...(data.tags??[]).flatMap(t=>t.list)].map(t=>[t.id,t])).values()])
    }).catch(()=>{})
    return ()=>{live=false}
  },[expanded,platform])
  const loadMore=(id:string,n:number,fresh=false)=>{
    const seq=++generation.current
    retry(false);loading(true)
    void getList(platform,id,sort(),n,fresh).then(data=>{
      if(seq!==generation.current)return
      append(prev=>[...new Map([...(n===1?[]:prev),...data.list].map(it=>[it.id,it])).values()])
      limit(data.list.length?pages(data):n);advance(n)
    }).catch(()=>{if(seq===generation.current)retry(true)}).finally(()=>{if(seq===generation.current)loading(false)})
  }
  const [page, turn] = useState(1)
  const [more, hasMore] = useState(false)
  const [failure, fail] = useState('')
  const [tiles, set] = useState<Tile[]>([])
  const [boards, rank] = useState<Tile[]>([])
  const [songs, tracks] = useState<LX.Music.MusicInfoOnline[]>([])
  const [busy, wait] = useState(true)
  const [refresh, reload] = useState(0)
  const forced = useRef(false)
  const [revision,revise]=useState(0)
  const key = selected ? (selected.chart?'board:':'list:'+platform+':')+selected.id : 'home:'+platform
  const update = () => {
    if (busy) return
    wait(true)
    turn(1)
    forced.current = true
    reload(n=>n+1)
  }
  const next=()=>{
    if(!more || busy || failure)return
    wait(true)
    turn(page+1)
  }
  const events=<CatalogEvents cacheKey={key} busy={busy} failed={!!failure} update={update}
    back={selected?back:expanded?()=>expand(false):undefined}/>
  useEffect(() => {
    let live = true
    wait(true)
    fail('')
    const force=forced.current
    forced.current=false
    const load = async() => {
      if(force) revise(Date.now())
      if (selected) {
        const fetchPage = async(fresh:boolean)=>selected.chart ? chart(selected.id,page,fresh) : getListDetail(selected.id,platform,page,fresh)
        const data=await (page===1?catalog(key,force,fetchPage):fetchPage(false))
        if (live) {
          count(data.total)
          if (page===1 && 'info' in data && data.info) describe(data.info)
          tracks(previous=>[...new Map([...(page===1?[]:previous),...data.list].map(song=>[song.id,song])).values()])
          hasMore(data.list.length>0 && page<Math.max(data.maxPage||0,Math.ceil(data.total/(data.limit||30))))
        }
        return
      }
      const [boardsResult,listsResult] = await catalog(key,force,async fresh=>{
        const results=await Promise.allSettled([
          getBoardsList(platform,fresh),
          Promise.resolve().then(()=>{
            const sorts=getSortList(platform)
            return getList(platform,'',(sorts.find(sort=>sort.tid==='recommend') ?? sorts[0]).id,1,fresh)
          }),
        ])
        return results
      })
      if (!live) return
      if (boardsResult.status==='fulfilled'){
        const nextBoards=boardsResult.value.slice(0,BOARD_LIMIT).map(item=>({...item,chart:true}))
        exposure.prune(nextBoards)
        rank(nextBoards)
      }
      if (listsResult.status==='fulfilled'){
        set(listsResult.value.list)
        if(!tag && cursor===1){append([]);limit(pages(listsResult.value))}
      }
      if (boardsResult.status==='rejected'||listsResult.status==='rejected') fail('部分数据加载失败')
    }
    void load().catch(() => { if (live) fail('加载失败，点击重试') }).finally(() => { if (live) wait(false) })
    return () => { live = false }
  }, [selected, refresh, platform, page])
  const currentOpen=useRef({capture,open})
  currentOpen.current={capture,open}
  const openBoard=useCallback((item:Tile,view?:View|null,url?:string)=>{
    const {capture,open}=currentOpen.current
    if(view && capture)capture(view,url,()=>open(item))
    else open(item)
  },[])
  const empty = <ListStatus icon="music" message="暂无内容" action="重新加载" onPress={update} />
  const header = (expanded:boolean) => <>
    <View style={[row,{ marginBottom: 16,minHeight:44 }]}>
      {expanded && <Action title="返回音乐库" icon="chevron-left" press={()=>expand(false)}/>}
      <View style={{flex:1}}><Label bold size={textSize.title}>{expanded?'推荐歌单':'音乐库'}</Label></View>
      <Label muted size={13}>{platforms.find(([id])=>id===platform)?.[1]}</Label>
    </View>
    {busy && !tiles.length && <ActivityIndicator color={t['c-primary']} />}
    {!!failure && !busy && <ListStatus icon="cloud-offline-outline" message={failure.replace("，点击重试", "")} action="重试" onPress={update} />}
  </>
  if (selected) {
    const info = {...selected,...details,name:details.name || selected.name,img:details.img || selected.img || songs[0]?.meta.picUrl || undefined,author:details.author || selected.author,source:platform}
    const matches = (s:Tile & {source:LX.OnlineSource})=>bookmarkMatches(s,info)
    const favorite = saved.some(matches)
    const fetchAll = async()=>more || total>songs.length ? (selected.chart ? chartAll(selected.id) : getListDetailAll(platform,selected.id)) : songs
    return <Page depth={2}><ArtworkRevision.Provider value={revision}>{events}<Collection heroOpacity={heroOpacity} trackScroll={trackScroll} info={info} tracks={songs} total={total} back={back??(()=>{})} busy={busy}
      favorite={favorite} toggle={()=>change(s=>({saved:s.saved?.some(matches)?s.saved.filter(v=>!matches(v)):[info,...(s.saved??[])]}))}
      all={fetchAll} play={(song,batch)=>{void playSelection('library:'+platform+':'+selected.id,song.id,batch??songs,!batch && (more || total>songs.length)?fetchAll:undefined)}}
      refresh={update} appending={page>1} retry={failure?()=>{wait(true);reload(n=>n+1)}:undefined} more={more?next:undefined}/></ArtworkRevision.Provider></Page>
  }
  const content={padding:space.page,paddingBottom:32+dockOverlap}
  const grid = (expanded:boolean) => <>
    {header(expanded)}
    {expanded && !!tags.length && <View style={[row,{flexWrap:'wrap',gap:8}]}>
      {[{id:'',name:'推荐'},...tags.filter(it=>it.id)].slice(0,15).map(it=><Button key={it.id} style={{padding:10,borderRadius:12,backgroundColor:it.id===tag?t['c-primary-alpha-800']:t['c-content-background']}}
        onPress={()=>{choose(it.id);append([]);advance(0);loadMore(it.id,1)}}><Label size={14} active={it.id===tag}>{it.name}</Label></Button>)}
    </View>}
      {!expanded && <View style={[row,{justifyContent:'space-between'}]}>
        <Label size={19} bold>推荐歌单</Label>
        {tiles.length>6 && <Button onPress={()=>{expand(true)}} style={({pressed})=>[row,{height:44,opacity:pressed?0.55:1}]}><Label muted size={13}>更多</Label><Glyph name="chevron-right" size={15} color={t['c-font-label']}/></Button>}
      </View>}
      {!tiles.length && !busy && !failure && empty}
      {!tiles.length && busy && <View style={[row,{flexWrap:'wrap',rowGap:16,justifyContent:'space-between',marginTop:12}]}>
        {[0,1,2,3,4,5].map(i=><View key={i} style={{width:'31%',aspectRatio:1,borderRadius:14,backgroundColor:t['c-border-background']}}/>)}
      </View>}
      <View style={[row,{ flexWrap:'wrap', justifyContent:'space-between', marginTop:12,marginBottom:24,rowGap:16,alignItems:"flex-start" }]}>
        {(expanded?[...new Map([...(tag?[]:tiles),...extra].map(it=>[it.id,it])).values()]:tiles.slice(0,6)).map(item => <Button key={item.id} onPressIn={()=>capture?.(anchors.get((expanded?'all:':'home:')+item.id)??null,item.img)} style={({pressed}) => ({ width:'31%', gap:8, opacity:pressed?0.72:1 })} onPress={() => capture?capture(anchors.get((expanded?'all:':'home:')+item.id)??null,item.img,()=>open(item)):open(item)}>
          {({pressed})=><><Pulse pressed={pressed} depth={0.98}><Art anchor={v=>{if(v)anchors.set((expanded?'all:':'home:')+item.id,v);else anchors.delete((expanded?'all:':'home:')+item.id)}} url={item.img} fluid /></Pulse><View style={{minHeight:Math.ceil(13*1.5*fontScale)*2}}><Label size={13} lines={2}>{item.name}</Label></View></>}
        </Button>)}
      </View>
      {!expanded && <Label size={19} bold>排行榜</Label>}
      {!expanded && !boards.length && !busy && !failure && empty}
    </>
  return <Page depth={expanded?1:0}><ArtworkRevision.Provider value={revision}>{events}
    <RetainedPage hidden={expanded}>
    <FlatList onRefresh={update} refreshing={busy && !!tiles.length} data={boards}
      keyExtractor={item=>item.id} onViewableItemsChanged={exposure.onChange} initialNumToRender={BOARD_LIMIT} removeClippedSubviews={false}
      windowSize={5} showsVerticalScrollIndicator={false} contentContainerStyle={content}
      ListHeaderComponent={grid(false)}
    renderItem={({item,index})=><ChartPreview refresh={refresh} info={item} exposure={exposure} expanded={expanded} index={index} open={openBoard}/>}
    />
    </RetainedPage>
    {expanded && <FlatList data={[]} renderItem={()=>null} ListHeaderComponent={grid(true)}
      onRefresh={()=>loadMore(tag,1,true)} refreshing={loadingMore && cursor===0} onEndReachedThreshold={0.5}
      onEndReached={!loadingMore && !retryMore && cursor<lastPage?()=>loadMore(tag,cursor+1):undefined}
      ListFooterComponent={retryMore?<Action title="重新加载" icon="refresh-cw" press={()=>loadMore(tag,cursor+1)}/>:loadingMore?<ActivityIndicator/>:null} showsVerticalScrollIndicator={false} contentContainerStyle={content}/>}
  </ArtworkRevision.Provider></Page>
}

const ChartPreview=memo(function ChartPreview({info,index,exposure,expanded,open,refresh}:{refresh:number,info:Tile,index:number,exposure:ReturnType<typeof boardExposure>,expanded:boolean,open:(info:Tile,view?:View|null,url?:string)=>void}) {
  const {width,fontScale}=useWindowDimensions()
  const visited=useSyncExternalStore(exposure.subscribe,()=>exposure.has(info.id))
  const visible=visited && !expanded
  const narrow=width<360 || fontScale>1.15
  const side=Math.round(Math.max(72,Math.min(108,(width-64)*0.32/Math.max(1,fontScale))))
  const seen=useRef<number>()
  const focused=useContext(LibraryFocus)
  const [tracks, show]=useState<LX.Music.MusicInfoOnline[]>([])
  const [working,wait]=useState(false)
  const t=useTheme()
  useEffect(()=>{
    if (!focused || !visible || (seen.current===refresh && due('board:'+info.id)>0)) return
    let live=true
    const timer=setTimeout(()=>{
      void catalog('board:'+info.id,refresh>0 && seen.current!==refresh,fresh=>chart(info.id,1,fresh)).then(data=>{
        if(live){seen.current=refresh;show(data.list.slice(0,3))}
      }).catch(()=>{})
    },120+index%3*120)
    return ()=>{live=false;clearTimeout(timer)}
  },[visible,focused,info.id,index,refresh])
  const url=info.img || tracks[0]?.meta.picUrl
  const art=useRef<View>(null)
  const [ready,loaded]=useState<string|null>()
  const enabled=useLibraryValue('tint')
  const tone=useCoverTone(enabled?url:null,ready===url && focused && visible,art)
  return <View style={[panel(t.isDark),{marginTop:12,overflow:'hidden'}]}>
    <View pointerEvents="none" style={{position:"absolute",top:-4,left:-4,right:-4,bottom:-4}}><Wash color={tone || t['c-content-background']} dark={t.isDark}/></View>
    <Button onPress={()=>open(info,art.current,url??undefined)} style={({pressed})=>[row,{gap:narrow?8:12,padding:12,opacity:pressed?0.75:1}]}>
      <View ref={art} collapsable={false}><Art size={side} url={url} onReady={()=>loaded(url)}/></View>
      <View style={{flex:1,gap:4}}>
        <View style={{paddingRight:32}}><Label bold size={17} lines={2}>{info.name}</Label></View>
        {!tracks.length && !!info.time && <Label muted size={12}>{info.time}</Label>}
        {tracks.slice(0,3).map((song,i)=><View key={i} style={[row,{gap:4}]}>
          <View style={{width:20}}><Label numeric size={12} muted>{String(i+1).padStart(2,'0')}</Label></View>
          <View style={{flex:1}}><Label size={13}>{song.name}</Label></View>
          {!!song.singer && <View style={{maxWidth:narrow?'32%':'36%',flexShrink:1}}><Label muted size={12}>{song.singer}</Label></View>}
        </View>)}
      </View>
    </Button>
    <View style={{position:'absolute',right:4,top:4,width:44,height:44,alignItems:'center',justifyContent:'center'}}>
    {working?<ActivityIndicator/>:<Action title={'播放'+info.name} icon="play" press={()=>{
      wait(true)
      void chartAll(info.id).then(list=>list.length?playSelection('chart:'+info.id,list[0].id,list):open(info)).catch(()=>open(info)).finally(()=>wait(false))
    }}/>}</View>
  </View>
})

// Keep back navigation and refresh timers scoped to the visible route.
function CatalogEvents({cacheKey,busy,failed,update,back}:{
  cacheKey:string,busy:boolean,failed:boolean,update:()=>void,back?:()=>void
}){
  const focused=useContext(LibraryFocus)
  const latest=useRef({update,back})
  latest.current={update,back}
  useEffect(()=>{
    if(!focused)return
    const handler=BackHandler.addEventListener('hardwareBackPress',()=>{
      const action=latest.current.back
      if(!action)return false
      action()
      return true
    })
    return ()=>handler.remove()
  },[focused])
  useEffect(()=>{
    if(!focused||busy)return
    const check=()=>{
      if(AppState.currentState==='active' && (failed||!due(cacheKey)))latest.current.update()
    }
    const timer=setTimeout(check,failed?lifetime:due(cacheKey)+50)
    const sub=AppState.addEventListener('change',check)
    return ()=>{clearTimeout(timer);sub.remove()}
  },[focused,busy,cacheKey,failed])
  return null
}
