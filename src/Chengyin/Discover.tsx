import { bookmarkMatches } from './logic'
import { Dialog, ChoiceRow } from './ui'
import { Button } from './gluestack'
import Collection, { type Cover as Tile } from './Collection'
import { useLibraryValue, change } from './library'
import { useEffect, useState, useRef } from 'react'
import { findNodeHandle, NativeModules, ActivityIndicator, BackHandler, View, FlatList } from 'react-native'
import { getListDetailAll, getList, getSortList, getListDetail } from '@/core/songlist'
import { getListDetailAll as chartAll, getBoardsList, getListDetail as chart } from '@/core/leaderboard'
import { useTheme } from '@/store/theme/hook'
import { ListStatus, Art, Label, Action, row } from './Controls'
import { playSelection } from './playback'

const platforms = [['wy','网易'],['kw','酷我'],['kg','酷狗'],['tx','企鹅'],['mg','咪咕']] as const
export default function Discover({ initial, back }: { initial?: Tile & { source: LX.OnlineSource }, back?: () => void }) {
  const t = useTheme()
  const saved = useLibraryValue('saved') ?? []
  const [total, count] = useState(0)
  const [details, describe] = useState<Partial<Tile>>({})
  const [expanded, expand] = useState(false)
  const [picker, pick] = useState(false)

  const [visible, setVisible] = useState<string[]>([])
  const visibility = useRef(({viewableItems}:{viewableItems:{item:Tile}[]})=>setVisible(viewableItems.map(v=>v.item.id))).current
  const scroll=useRef(0)
  const [platform, choose] = useState<LX.OnlineSource>(initial?.source ?? 'wy')
  const [page, turn] = useState(1)
  const [more, hasMore] = useState(false)
  const [failure, fail] = useState('')
  const open = (item?: Tile) => {
    if (!item && back) return back()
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
  useEffect(()=>{
    if(!expanded || selected) return
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{expand(false);return true})
    return ()=>sub.remove()
  },[expanded,selected])
  const [songs, tracks] = useState<LX.Music.MusicInfoOnline[]>([])
  const [busy, wait] = useState(true)
  const [refresh, reload] = useState(0)
  useEffect(() => {
    if (!selected) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { open(); return true })
    return () => sub.remove()
  }, [selected])
  useEffect(() => {
    let live = true
    wait(true)
    fail('')
    const load = async() => {
      if (selected) {
        const data = selected.chart ? await chart(selected.id, page, !!refresh) : await getListDetail(selected.id, platform, page, !!refresh)
        if (live) {
          count(data.total)
          if ('info' in data && data.info) describe(data.info)
          tracks(old => [...new Map([...(page === 1 ? [] : old), ...data.list].map(song => [song.id, song])).values()])
          hasMore(data.list.length > 0 && page < Math.max(data.maxPage || 0, Math.ceil(data.total / (data.limit || 30))))
        }
        return
      }
      const outcomes = await Promise.allSettled([
        getBoardsList(platform).then(items => { if (live) rank(items.slice(0, 10).map(item => ({ ...item, chart: true }))) }),
        Promise.resolve().then(() => getList(platform, '', (getSortList(platform).find(sort => sort.tid === 'recommend') ?? getSortList(platform)[0]).id, 1, !!refresh)).then(data => { if (live) set(data.list) }),
      ])
      if (live && outcomes.some(item => item.status === 'rejected')) fail('部分内容加载失败，点击重试')
    }
    void load().catch(() => { if (live) fail('加载失败，点击重试') }).finally(() => { if (live) wait(false) })
    return () => { live = false }
  }, [selected, refresh, platform, page])
  const empty = <ListStatus icon="music" message="暂无内容" action="重新加载" onPress={() => reload(refresh + 1)} />
  const header = <>
    <View style={[row,{ marginBottom: 10 }]}>
      {expanded && <Action title="返回音乐库" icon="chevron-left" press={()=>expand(false)}/>}
      <View style={{flex:1}}><Label bold size={24}>{expanded?'推荐歌单':'音乐库'}</Label></View>
      <Button accessibilityLabel="切换音乐平台" style={[row,{backgroundColor:t['c-primary-alpha-800'],borderRadius:22,paddingHorizontal:16,minHeight:42}]} onPress={()=>pick(true)}>
        <Label active bold>{platforms.find(([id])=>id===platform)?.[1]}  ▾</Label>
      </Button>
      <Dialog title="音乐平台" icon="music" visible={picker} dismiss={()=>pick(false)}>
        <View style={{gap:7}}>{platforms.map(([id,title])=><ChoiceRow key={id} label={title} selected={id===platform} press={()=>{
          pick(false)
          if(id!==platform){set([]);rank([]);scroll.current=0;choose(id)}
        }}/>)}</View>
      </Dialog>
    </View>
    {busy && <ActivityIndicator color={t['c-primary']} />}
    {!!failure && !busy && <ListStatus icon="cloud-offline-outline" message={failure.replace("，点击重试", "")} action="重试" onPress={() => reload(refresh + 1)} />}
  </>
  if (selected) {
    const info = {...selected,...details,name:details.name || selected.name,img:details.img || selected.img || songs[0]?.meta.picUrl || undefined,author:details.author || selected.author,source:platform}
    const matches = (s:Tile & {source:LX.OnlineSource})=>bookmarkMatches(s,info)
    const favorite = saved.some(matches)
    const fetchAll = async()=>more || total>songs.length ? (selected.chart ? chartAll(selected.id) : getListDetailAll(platform,selected.id)) : songs
    return <Collection info={info} tracks={songs} total={total} back={()=>open()} busy={busy}
      favorite={favorite} toggle={()=>change(s=>({saved:s.saved?.some(matches)?s.saved.filter(v=>!matches(v)):[info,...(s.saved??[])]}))}
      all={fetchAll} play={(song,batch)=>{void playSelection('library:'+platform+':'+selected.id,song.id,batch??songs)}}
      retry={failure?()=>reload(refresh+1):undefined} more={more?()=>turn(page+1):undefined}/>
  }
  return <FlatList key={platform+(expanded?'all':'home')} data={expanded?[]:boards} keyExtractor={item=>item.id} onViewableItemsChanged={visibility} initialNumToRender={3} windowSize={5} showsVerticalScrollIndicator={false} contentContainerStyle={{padding:20}}
    onScroll={e=>{scroll.current=e.nativeEvent.contentOffset.y}} contentOffset={{x:0,y:scroll.current}}
    ListHeaderComponent={<>
    {header}
      {!expanded && <View style={[row,{justifyContent:'space-between'}]}>
        <Label size={19} bold>推荐歌单</Label>
        {tiles.length>6 && <Button onPress={()=>{scroll.current=0;expand(true)}} style={{padding:10}}><Label muted>更多  ›</Label></Button>}
      </View>}
      {!tiles.length && !busy && !failure && empty}
      {!tiles.length && busy && <View style={[row,{flexWrap:'wrap',rowGap:16,justifyContent:'space-between',marginTop:12}]}>
        {[0,1,2,3,4,5].map(i=><View key={i} style={{width:'31%',aspectRatio:1,borderRadius:14,backgroundColor:t['c-border-background']}}/>)}
      </View>}
      <View style={[row,{ flexWrap:'wrap', justifyContent:'space-between', marginVertical:16, rowGap:18 }]}>
        {tiles.slice(0,expanded?tiles.length:6).map(item => <Button key={item.id} style={({pressed}) => ({ width:'31%', gap:7, opacity:pressed?0.6:1 })} onPress={() => open(item)}>
          <Art url={item.img} fluid /><Label size={13} lines={2}>{item.name}</Label>
        </Button>)}
      </View>
      {!expanded && <Label size={19} bold>排行榜</Label>}
      {!expanded && !boards.length && !busy && !failure && empty}
    </>}
    renderItem={({item,index})=><ChartPreview info={item} visible={visible.includes(item.id)} index={index} open={()=>open(item)}/>}
  />
}

function ChartPreview({info,index,visible,open}:{info:Tile,index:number,visible:boolean,open:()=>void}) {
  const [tracks, show]=useState<LX.Music.MusicInfoOnline[]>([])
  const [working,wait]=useState(false)
  const t=useTheme()
  useEffect(()=>{
    if (!visible || tracks.length) return
    let live=true
    const timer=setTimeout(()=>{
      void chart(info.id,1).then(data=>{if(live) show(data.list.slice(0,3))}).catch(()=>{})
    },120+index%3*120)
    return ()=>{live=false;clearTimeout(timer)}
  },[visible,info.id,index,tracks.length])
  const url=info.img || tracks[0]?.meta.picUrl
  const art=useRef<View>(null)
  const [ready,loaded]=useState<string|null>()
  const [color,tint]=useState<string>()
  const enabled=useLibraryValue('tint')
  useEffect(()=>{
    tint(undefined)
    if(!enabled || !ready || ready!==url || !NativeModules.ChengyinArtwork) return
    let live=true
    const frame=requestAnimationFrame(()=>{
      const tag=findNodeHandle(art.current)
      if(tag) void NativeModules.ChengyinArtwork.sample(tag).then((c:string)=>{if(live && c)tint(c)}).catch(()=>{})
    })
    return ()=>{live=false;cancelAnimationFrame(frame)}
  },[url,ready,enabled])
  return <View style={{marginTop:12,borderRadius:18,overflow:'hidden',backgroundColor:t['c-content-background']}}>
    <View pointerEvents="none" style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:color||t['c-primary'],opacity:t.isDark?0.32:0.17}}/>
    <Button onPress={open} style={[row,{gap:12,padding:9}]}>
      <View ref={art} collapsable={false}><Art size={100} url={url} onReady={()=>loaded(url)}/></View>
      <View style={{flex:1,gap:5}}>
        <View style={{paddingRight:36}}><Label bold size={17}>{info.name}</Label></View>
        {!!info.time && <Label muted size={12}>{info.time}</Label>}
        {tracks.map((song,i)=><Label key={i} size={12}>{i+1}   {song.name} · {song.singer}</Label>)}
      </View>
    </Button>
    <View style={{position:'absolute',right:2,top:2}}>
    {working?<ActivityIndicator/>:<Action title={'播放'+info.name} icon="play" press={()=>{
      wait(true)
      void chartAll(info.id).then(list=>list.length?playSelection('chart:'+info.id,list[0].id,list):open()).catch(open).finally(()=>wait(false))
    }}/>}</View>
  </View>
}
