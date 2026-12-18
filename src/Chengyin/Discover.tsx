import { Button } from './gluestack'
import SongRow from './SongRow'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { usePlaying } from './usePlaying'
import { useEffect, useState } from 'react'
import { ActivityIndicator, BackHandler, View, FlatList, ScrollView } from 'react-native'
import { getList, getSortList, getListDetail } from '@/core/songlist'
import { getBoardsList, getListDetail as chart } from '@/core/leaderboard'
import { useTheme } from '@/store/theme/hook'
import { ListStatus, Art, Label, Action, row } from './Controls'
import { playSelection } from './playback'

type Tile = { name: string, id: string, img?: string, chart?: boolean }
const platforms = [['wy','网易'],['kw','酷我'],['kg','酷狗'],['tx','企鹅'],['mg','咪咕']] as const
export default function Discover({ initial, back }: { initial?: Tile & { source: LX.OnlineSource }, back?: () => void }) {
  const t = useTheme()
  const music = usePlayerMusicInfo()
  const playing = usePlaying()
  const [platform, choose] = useState<LX.OnlineSource>(initial?.source ?? 'wy')
  const [page, turn] = useState(1)
  const [more, hasMore] = useState(false)
  const [failure, fail] = useState('')
  const open = (item?: Tile) => {
    if (!item && back) return back()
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
          tracks(old => [...new Map([...(page === 1 ? [] : old), ...data.list].map(song => [song.id, song])).values()])
          hasMore(data.list.length > 0 && page < Math.max(data.maxPage || 0, Math.ceil(data.total / (data.limit || 30))))
        }
        return
      }
      const outcomes = await Promise.allSettled([
        getBoardsList(platform).then(items => { if (live) rank(items.slice(0, 10).map(item => ({ ...item, chart: true }))) }),
        Promise.resolve().then(() => getList(platform, '', (getSortList(platform).find(sort => sort.tid === 'recommend') ?? getSortList(platform)[0]).id, 1, !!refresh)).then(data => { if (live) set(data.list.slice(0, 9)) }),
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
  if (selected) return <FlatList key={selected.id} contentContainerStyle={{padding:20}} data={songs} keyExtractor={item => item.id}
      ListHeaderComponent={header} ListEmptyComponent={!busy && !failure ? empty : null}
      ListFooterComponent={more && !busy && !failure ? <Button style={{padding:20,alignItems:'center'}} onPress={() => turn(page+1)}><Label active>加载更多</Label></Button> : null}
      renderItem={({item}) => <SongRow item={item} active={music.id === item.id} playing={playing}
        onPlay={() => { void playSelection('library:' + platform + ':' + selected.id, item.id, songs) }} />}
    />
  return <ScrollView contentContainerStyle={{padding:20}}>
    {header}
    <View style={[row,{marginBottom:20}]}>
      {platforms.map(([id,title]) => <Button key={id} accessibilityRole="tab" accessibilityState={{selected:id===platform}}
        style={{flex:1,alignItems:'center',paddingVertical:10,borderRadius:20,backgroundColor:id===platform?t['c-primary-alpha-800']:'transparent'}}
        onPress={() => { if (id !== platform) { set([]); rank([]); choose(id) } }}>
        <Label active={id===platform} muted size={14}>{title}</Label>
      </Button>)}
    </View>

      <Label size={18} bold>推荐歌单</Label>
      {!tiles.length && !busy && empty}
      <View style={[row,{ flexWrap:'wrap', justifyContent:'space-between', marginVertical:16, rowGap:18 }]}>
        {tiles.map(item => <Button key={item.id} style={({pressed}) => ({ width:'31%', gap:7, opacity:pressed?0.6:1 })} onPress={() => open(item)}>
          <Art url={item.img} fluid /><Label size={13}>{item.name}</Label>
        </Button>)}
      </View>
      <Label size={18} bold>排行榜</Label>
      {!boards.length && !busy && empty}
      {boards.map((item,i) => <Button key={item.id} onPress={() => open(item)} style={({pressed}) => [row,{ gap:16,minHeight:58,opacity:pressed?0.55:1 }]}>
        <Label active={i<3} muted bold size={19}>{String(i+1).padStart(2,'0')}</Label><View style={{flex:1}}><Label bold>{item.name}</Label></View><Label muted>›</Label>
      </Button>)}
  </ScrollView>
}
