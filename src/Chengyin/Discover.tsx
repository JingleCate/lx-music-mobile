import { LibraryFocus } from './LibraryFocus'
import { Page } from './Entrance'
import { Pulse } from './Motion'
import { dockOverlap } from './design'
import Glyph from './Glyph'
import { panel, space, textSize } from './design'
import { Wash } from './Surface'
import { catalog, due, lifetime } from './catalog'
import { AppState } from 'react-native'
import { bookmarkMatches } from './logic'
import { platforms } from './library'
import { Button } from './gluestack'
import Collection, { type Cover as Tile } from './Collection'
import { useLibraryValue, change } from './library'
import { useContext, useEffect, useState, useRef } from 'react'
import { findNodeHandle, NativeModules, ActivityIndicator, BackHandler, View, FlatList } from 'react-native'
import { getListDetailAll, getList, getSortList, getListDetail } from '@/core/songlist'
import { getListDetailAll as chartAll, getBoardsList, getListDetail as chart } from '@/core/leaderboard'
import { useTheme } from '@/store/theme/hook'
import { ArtworkRevision, ListStatus, Art, Label, Action, row } from './Controls'
import { playSelection } from './playback'

export default function Discover({ initial, back }: { initial?: Tile & { source: LX.OnlineSource }, back?: () => void }) {
  const t = useTheme()
  const saved = useLibraryValue('saved') ?? []
  const [total, count] = useState(0)
  const [details, describe] = useState<Partial<Tile>>({})
  const [expanded, expand] = useState(false)
  const preferred = useLibraryValue('platform')

  const [visible, setVisible] = useState<string[]>([])
  const visibility = useRef(({viewableItems}:{viewableItems:{item:Tile}[]})=>setVisible(viewableItems.map(v=>v.item.id))).current
  const scroll=useRef(0)
  const platform = initial?.source ?? preferred
  const [page, turn] = useState(1)
  const [more, hasMore] = useState(false)
  const [failure, fail] = useState('')
  const open = (item?: Tile) => {
    if (!item && back) return back()
    revise(0)
    count(0)
    describe({})
    turn(1)
    tracks([])
    hasMore(false)
    fail('')
    select(item)
  }
  const [tiles, set] = useState<Tile[]>([])
  const [boards, rank] = useState<Tile[]>([])
  const [selected, select] = useState<Tile | undefined>(initial)
  const [songs, tracks] = useState<LX.Music.MusicInfoOnline[]>([])
  const [busy, wait] = useState(true)
  const [refresh, reload] = useState(0)
  const forced = useRef(false)
  const [revision,revise]=useState(0)
  const key = selected ? (selected.chart?'board:':'list:'+platform+':')+selected.id : 'home:'+platform
  const update = () => {
    forced.current = true
    reload(n=>n+1)
  }
  const events=<CatalogEvents cacheKey={key} busy={busy} failed={!!failure} update={update}
    back={selected?()=>open():expanded?()=>expand(false):undefined}/>
  useEffect(() => {
    let live = true
    wait(true)
    fail('')
    const force=forced.current
    forced.current=false
    const load = async() => {
      if(force) revise(Date.now())
      if (selected) {
        const batch:LX.Music.MusicInfoOnline[]=[]
        const fetchPage = async(p:number,fresh:boolean)=>selected.chart ? chart(selected.id,p,fresh) : getListDetail(selected.id,platform,p,fresh)
        let data=await catalog(key,force,async fresh=>fetchPage(1,fresh))
        batch.push(...data.list)
        for(let p=2;live && p<=page && p<=Math.max(data.maxPage||0,Math.ceil(data.total/(data.limit||30)));p++){
          data=await fetchPage(p,false)
          batch.push(...data.list)
        }
        if (live) {
          count(data.total)
          if ('info' in data && data.info) describe(data.info)
          tracks([...new Map(batch.map(song => [song.id, song])).values()])
          hasMore(data.list.length > 0 && page < Math.max(data.maxPage || 0, Math.ceil(data.total / (data.limit || 30))))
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
      if (boardsResult.status==='fulfilled') rank(boardsResult.value.slice(0,10).map(item=>({...item,chart:true})))
      if (listsResult.status==='fulfilled') set(listsResult.value.list)
      if (boardsResult.status==='rejected'||listsResult.status==='rejected') fail('部分数据加载失败')
    }
    void load().catch(() => { if (live) fail('加载失败，点击重试') }).finally(() => { if (live) wait(false) })
    return () => { live = false }
  }, [selected, refresh, platform, page])
  const empty = <ListStatus icon="music" message="暂无内容" action="重新加载" onPress={update} />
  const header = <>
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
    return <Page depth={selected?2:expanded?1:0}><ArtworkRevision.Provider value={revision}>{events}<Collection info={info} tracks={songs} total={total} back={()=>open()} busy={busy}
      favorite={favorite} toggle={()=>change(s=>({saved:s.saved?.some(matches)?s.saved.filter(v=>!matches(v)):[info,...(s.saved??[])]}))}
      all={fetchAll} play={(song,batch)=>{void playSelection('library:'+platform+':'+selected.id,song.id,batch??songs)}}
      refresh={update} retry={failure?update:undefined} more={more?()=>turn(page+1):undefined}/></ArtworkRevision.Provider></Page>
  }
  return <Page depth={expanded?1:0}><ArtworkRevision.Provider value={revision}>{events}<FlatList onRefresh={update} refreshing={busy && !!tiles.length} key={platform+(expanded?'all':'home')} data={expanded?[]:boards} keyExtractor={item=>item.id} onViewableItemsChanged={visibility} initialNumToRender={3} windowSize={5} showsVerticalScrollIndicator={false} contentContainerStyle={{padding:space.page,paddingBottom:32+dockOverlap}}
    onScroll={e=>{scroll.current=e.nativeEvent.contentOffset.y}} contentOffset={{x:0,y:scroll.current}}
    ListHeaderComponent={<>
    {header}
      {!expanded && <View style={[row,{justifyContent:'space-between'}]}>
        <Label size={19} bold>推荐歌单</Label>
        {tiles.length>6 && <Button onPress={()=>{scroll.current=0;expand(true)}} style={({pressed})=>[row,{height:44,opacity:pressed?0.55:1}]}><Label muted size={13}>更多</Label><Glyph name="chevron-right" size={15} color={t['c-font-label']}/></Button>}
      </View>}
      {!tiles.length && !busy && !failure && empty}
      {!tiles.length && busy && <View style={[row,{flexWrap:'wrap',rowGap:16,justifyContent:'space-between',marginTop:12}]}>
        {[0,1,2,3,4,5].map(i=><View key={i} style={{width:'31%',aspectRatio:1,borderRadius:14,backgroundColor:t['c-border-background']}}/>)}
      </View>}
      <View style={[row,{ flexWrap:'wrap', justifyContent:'space-between', marginTop:10,marginBottom:26,rowGap:18 }]}>
        {tiles.slice(0,expanded?tiles.length:6).map(item => <Button key={item.id} style={({pressed}) => ({ width:'31%', gap:8, opacity:pressed?0.72:1 })} onPress={() => open(item)}>
          {({pressed})=><><Pulse pressed={pressed} depth={0.955}><Art url={item.img} fluid /></Pulse><Label size={13} lines={2}>{item.name}</Label></>}
        </Button>)}
      </View>
      {!expanded && <Label size={19} bold>排行榜</Label>}
      {!expanded && !boards.length && !busy && !failure && empty}
    </>}
    renderItem={({item,index})=><ChartPreview refresh={refresh} info={item} visible={visible.includes(item.id)} index={index} open={()=>open(item)}/>}
  /></ArtworkRevision.Provider></Page>
}

function ChartPreview({info,index,visible,open,refresh}:{refresh:number,info:Tile,index:number,visible:boolean,open:()=>void}) {
  const seen=useRef(refresh)
  const [tracks, show]=useState<LX.Music.MusicInfoOnline[]>([])
  const [working,wait]=useState(false)
  const t=useTheme()
  useEffect(()=>{
    if (!visible) return
    let live=true
    const timer=setTimeout(()=>{
      void catalog('board:'+info.id,seen.current!==refresh,fresh=>chart(info.id,1,fresh)).then(data=>{
        if(live){seen.current=refresh;show(data.list.slice(0,3))}
      }).catch(()=>{})
    },120+index%3*120)
    return ()=>{live=false;clearTimeout(timer)}
  },[visible,info.id,index,refresh])
  const url=info.img || tracks[0]?.meta.picUrl
  const art=useRef<View>(null)
  const [ready,loaded]=useState<{url?:string|null}>()
  const [color,tint]=useState<string>()
  const enabled=useLibraryValue('tint')
  useEffect(()=>{
    tint(undefined)
    if(!enabled || !ready?.url || ready.url!==url || !NativeModules.ChengyinArtwork) return
    let live=true
    const frame=requestAnimationFrame(()=>{
      const tag=findNodeHandle(art.current)
      if(tag) void NativeModules.ChengyinArtwork.sample(tag).then((c:string)=>{if(live && c)tint(c)}).catch(()=>{})
    })
    return ()=>{live=false;cancelAnimationFrame(frame)}
  },[url,ready,enabled])
  return <View style={[panel(t.isDark),{marginTop:14,overflow:'hidden'}]}>
    <Wash color={color||t['c-primary']} dark={t.isDark}/>
    <Button onPress={open} style={({pressed})=>[row,{gap:14,padding:12,opacity:pressed?0.75:1}]}>
      <View ref={art} collapsable={false}><Art size={108} url={url} onReady={()=>loaded({url})}/></View>
      <View style={{flex:1,gap:5}}>
        <View style={{paddingRight:36}}><Label bold size={17}>{info.name}</Label></View>
        {!tracks.length && !!info.time && <Label muted size={12}>{info.time}</Label>}
        {tracks.map((song,i)=><View key={i} style={[row,{gap:6}]}>
          <View style={{width:15}}><Label size={12} bold muted>{String(i+1).padStart(2,'0')}</Label></View>
          <View style={{flexShrink:1}}><Label size={13}>{song.name}</Label></View>
          {!!song.singer && <View style={{maxWidth:'38%',flexShrink:2}}><Label muted size={12}>{song.singer}</Label></View>}
        </View>)}
      </View>
    </Button>
    <View style={{position:'absolute',right:3,top:3,width:44,height:44,alignItems:'center',justifyContent:'center'}}>
    {working?<ActivityIndicator/>:<Action title={'播放'+info.name} icon="play" press={()=>{
      wait(true)
      void chartAll(info.id).then(list=>list.length?playSelection('chart:'+info.id,list[0].id,list):open()).catch(open).finally(()=>wait(false))
    }}/>}</View>
  </View>
}

// Only this effect boundary subscribes to tab changes. Switching tabs does not
// remount or reconcile the catalog's FlatList and its artwork.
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
