import SongMenu from './SongMenu'
import { useEffect, useState } from 'react'
import { ActivityIndicator, BackHandler, Pressable, View } from 'react-native'
import { getList, getSortList, getListDetail } from '@/core/songlist'
import { getBoardsList, getListDetail as chart } from '@/core/leaderboard'
import { useTheme } from '@/store/theme/hook'
import { Art, Label, Action, row } from './Controls'
import { setTempList } from '@/core/list'
import { playListById } from '@/core/player/player'
import { toast } from '@/utils/tools'

type Tile = { name: string, id: string, img?: string, chart?: boolean }
const platform = 'wy'
export default function Discover() {
  const t = useTheme()
  const [tiles, set] = useState<Tile[]>([])
  const [boards, rank] = useState<Tile[]>([])
  const [selected, select] = useState<Tile>()
  const [songs, tracks] = useState<LX.Music.MusicInfoOnline[]>([])
  const [busy, wait] = useState(true)
  const [refresh, reload] = useState(0)
  useEffect(() => {
    if (!selected) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { select(undefined); return true })
    return () => sub.remove()
  }, [selected])
  useEffect(() => {
    let live = true
    wait(true)
    tracks([])
    const load = async() => {
      if (selected) {
        const data = selected.chart ? await chart(selected.id, 1, !!refresh) : await getListDetail(selected.id, platform, 1, !!refresh)
        if (live) tracks(data.list)
        return
      }
      await Promise.allSettled([
        getBoardsList(platform).then(items => { if (live) rank(items.slice(0, 10).map(item => ({ ...item, chart: true }))) }),
        getList(platform, '', (getSortList(platform).find(sort => sort.tid === 'recommend') ?? getSortList(platform)[0]).id, 1, !!refresh).then(data => { if (live) set(data.list.slice(0, 9)) }),
      ])
    }
    void load().catch(() => { if (live) toast('加载失败，请刷新重试') }).finally(() => { if (live) wait(false) })
    return () => { live = false }
  }, [selected, refresh])
  const empty = <Pressable style={{ paddingVertical: 18 }} onPress={() => reload(refresh + 1)}><Label muted>暂无内容，点此重试</Label></Pressable>
  return <>
    <View style={[row,{ marginBottom: 16 }]}>
      {selected && <Action title="返回音乐库" icon="chevron-left" press={() => select(undefined)} />}
      <View style={{flex:1}}><Label bold size={22}>{selected?.name ?? '音乐库'}</Label></View>
      <Action icon="refresh-cw" title="刷新" press={() => reload(refresh + 1)} />
    </View>
    {busy && <ActivityIndicator color={t['c-primary']} />}
    {selected ? <>
      {!busy && !songs.length && empty}
      {songs.map((song,i) => <Pressable key={song.id+i} style={({pressed}) => [row,{gap:12,minHeight:64,opacity:pressed?0.55:1}]} onPress={() => {
        void setTempList('library:' + selected.id, songs).then(() => playListById('temp', song.id)).catch(() => toast('无法播放'))
      }}><Art url={song.meta.picUrl} /><View style={{flex:1}}><Label bold>{song.name}</Label><Label muted size={13}>{song.singer}</Label></View><Label muted size={12}>{song.interval}</Label><SongMenu song={song} /></Pressable>)}
    </> : <>
      <Label size={18} bold>推荐歌单</Label>
      {!tiles.length && !busy && empty}
      <View style={[row,{ flexWrap:'wrap', justifyContent:'space-between', marginVertical:16, rowGap:18 }]}>
        {tiles.map(item => <Pressable key={item.id} style={({pressed}) => ({ width:'31%', gap:7, opacity:pressed?0.6:1 })} onPress={() => select(item)}>
          <Art url={item.img} fluid /><Label size={13}>{item.name}</Label>
        </Pressable>)}
      </View>
      <Label size={18} bold>排行榜</Label>
      {!boards.length && !busy && empty}
      {boards.map((item,i) => <Pressable key={item.id} onPress={() => select(item)} style={({pressed}) => [row,{ gap:16,minHeight:58,opacity:pressed?0.55:1 }]}>
        <Label active={i<3} muted bold size={19}>{String(i+1).padStart(2,'0')}</Label><View style={{flex:1}}><Label bold>{item.name}</Label></View><Label muted>›</Label>
      </Pressable>)}
    </>}
  </>
}
