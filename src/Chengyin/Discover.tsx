import { bookmarkMatches } from './logic'
import { Button } from './gluestack'
import Collection, { type Cover as Tile } from './Collection'
import { useLibraryValue, change } from './library'
import { useEffect, useState, useRef } from 'react'
import { ActivityIndicator, BackHandler, View, FlatList, ScrollView } from 'react-native'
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
  const [limit, show] = useState(9)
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
    <View style={[row,{ marginBottom: 16 }]}>
      {selected && <Action title="返回音乐库" icon="chevron-left" press={() => open()} />}
      <View style={{flex:1}}><Label bold size={22}>{selected?.name ?? '音乐库'}</Label></View>
      <Action icon="refresh-cw" title="刷新" press={() => { turn(1); reload(refresh + 1) }} />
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
  return <FlatList data={boards} keyExtractor={item=>item.id} onViewableItemsChanged={visibility} initialNumToRender={3} windowSize={5} showsVerticalScrollIndicator={false} contentContainerStyle={{padding:20}}
    onScroll={e=>{scroll.current=e.nativeEvent.contentOffset.y}} contentOffset={{x:0,y:scroll.current}}
    ListHeaderComponent={<>
    {header}
    <View style={[row,{marginBottom:20}]}>
      {platforms.map(([id,title]) => <Button key={id} accessibilityRole="tab" accessibilityState={{selected:id===platform}}
        style={{flex:1,alignItems:'center',paddingVertical:10,borderRadius:20,backgroundColor:id===platform?t['c-primary-alpha-800']:'transparent'}}
        onPress={() => { if (id !== platform) { set([]); rank([]); show(9); scroll.current=0; choose(id) } }}>
        <Label active={id===platform} muted size={14}>{title}</Label>
      </Button>)}
    </View>

      <Label size={18} bold>推荐歌单</Label>
      {!tiles.length && !busy && !failure && empty}
      {!tiles.length && busy && <View style={[row,{justifyContent:'space-between',marginTop:12}]}>
        {[0,1,2].map(i=><View key={i} style={{width:'31%',aspectRatio:1,borderRadius:14,backgroundColor:t['c-border-background']}}/>)}
      </View>}
      <View style={[row,{ flexWrap:'wrap', justifyContent:'space-between', marginVertical:16, rowGap:18 }]}>
        {tiles.slice(0,limit).map(item => <Button key={item.id} style={({pressed}) => ({ width:'31%', gap:7, opacity:pressed?0.6:1 })} onPress={() => open(item)}>
          <Art url={item.img} fluid /><Label size={13} lines={2}>{item.name}</Label>
        </Button>)}
      </View>
      {tiles.length>limit && <Button style={{padding:12}} onPress={()=>show(limit+9)}><Label active>查看更多</Label></Button>}
      <Label size={18} bold>排行榜</Label>
      {!boards.length && !busy && !failure && empty}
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
  return <View style={[row,{marginTop:12,padding:12,borderRadius:18,backgroundColor:t['c-content-background']}]}>
    <Button onPress={open} style={[row,{gap:12,flex:1,minHeight:92}]}>
      <Art size={68} url={info.img || tracks[0]?.meta.picUrl}/>
      <View style={{flex:1,gap:3}}>
        <Label bold active={index<3}>{info.name}</Label>
        {!!info.time && <Label muted size={12}>{info.time}</Label>}
        {tracks.map((song,i)=><Label key={i} muted size={12}>{i+1}  {song.name} · {song.singer}</Label>)}
      </View>
    </Button>
    {working?<ActivityIndicator/>:<Action title={'播放'+info.name} icon="play" press={()=>{
      wait(true)
      void chartAll(info.id).then(list=>list.length?playSelection('chart:'+info.id,list[0].id,list):open()).catch(open).finally(()=>wait(false))
    }}/>}
  </View>
}
