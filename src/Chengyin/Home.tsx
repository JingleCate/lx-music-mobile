import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { useState } from 'react'
import { Alert, FlatList, TouchableOpacity, View, StyleSheet } from 'react-native'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import { useTheme } from '@/store/theme/hook'
import { useStatusbarHeight } from '@/store/common/hook'
import { useMyList } from '@/store/list/hook'
import { useIsPlay, usePlayerMusicInfo } from '@/store/player/hook'
import { getListMusics } from '@/core/list'
import { playListById, togglePlay } from '@/core/player/player'
import { toast } from '@/utils/tools'
import { change, rank, useLibrary, type Entry } from './library'

const replay = async(item: Entry) => {
  try {
    const songs = await getListMusics(item.list)
    if (!songs.some(song => song.id === item.id)) {
      toast('这首歌已从原列表移除')
      return
    }
    await playListById(item.list, item.id)
  } catch { toast('暂时无法打开这首歌') }
}

export default function Home({ open, search }: { open: (id: string) => void, search: () => void }) {
  const theme = useTheme()
  const top = useStatusbarHeight()
  const lists = useMyList()
  const data = useLibrary()
  const music = usePlayerMusicInfo()
  const playing = useIsPlay()
  const [expanded, expand] = useState(false)
  const [editing, edit] = useState(false)
  const { ordered, frequent, recent } = rank(lists.map(item => item.id), data)
  const names = new Map<string, string>(lists.map(item => [item.id, item.name] as const))
  const grid = data.grid && !editing
  const tint = theme['c-primary-alpha-900']
  const accent = theme['c-primary-font-active']
  const button = (label: string, press: () => void, disabled = false) => (
    <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={press} style={[s.btn, { opacity: disabled ? 0.35 : 1 }]}>
      <Text size={14} color={accent}>{label}</Text>
    </TouchableOpacity>
  )
  const move = (index: number, delta: number) => {
    const next = [...ordered]
    const target = index + delta
    if (!next[target]) return
    next.splice(target, 0, ...next.splice(index, 1))
    change(() => ({ order: next, pinned: next.filter(id => data.pinned.includes(id)) }))
  }
  const clear = () => Alert.alert('清空本机听歌记录？', '最近播放和常听歌单会一起重置，歌单内容不受影响。', [
    { text: '取消', style: 'cancel' },
    { text: '清空', style: 'destructive', onPress: () => { change(() => ({ recent: [] })) } },
  ])
  return (
    <FlatList key={grid ? 'grid' : 'rows'} data={ordered} keyExtractor={id => id}
      numColumns={grid ? 2 : 1} style={{ flex: 1 }} contentContainerStyle={{ paddingTop: top + 8, paddingHorizontal: 14, paddingBottom: 16 }}
      ListHeaderComponent={<View>
        <TouchableOpacity style={[s.hero, { backgroundColor: theme['c-primary-alpha-800'] }]}
          onPress={() => {
            if (music.id) togglePlay()
            else if (recent.length) void replay(recent[0])
            else search()
          }}>
          {music.pic ? <Image url={music.pic} style={s.art} /> : null}
          <TouchableOpacity style={s.info} disabled={!music.id}
            accessibilityLabel="打开正在播放" onPress={() => { navigations.pushPlayDetailScreen(commonState.componentIds.home!) }}>
            <Text size={13} color={accent}>{playing ? '正在播放' : music.id || recent.length ? '继续收听' : '从搜索开始'}</Text>
            <Text size={20} numberOfLines={1} style={s.title}>{music.name || recent[0]?.name || '找一首喜欢的歌'}</Text>
            <Text size={13} numberOfLines={1}>{music.singer || recent[0]?.singer || '搜索歌曲、歌手或歌单'}</Text>
          </TouchableOpacity>
          <Text size={21}>{playing ? 'Ⅱ' : '▶'}</Text>
        </TouchableOpacity>
        {recent.length ? <>
          <View style={s.row}><Text size={18} style={s.title}>最近播放</Text>
            {recent.length > 5 ? button(expanded ? '收起' : '查看全部', () => { expand(!expanded) }) : null}{button('清空', clear)}</View>
          <FlatList scrollEnabled={false} data={expanded ? recent : recent.slice(0, 5)} keyExtractor={item => item.id}
            renderItem={({ item, index }) => (
              <TouchableOpacity style={[s.recent, { backgroundColor: tint }]} onPress={() => { void replay(item) }}>
                <Text color={accent} size={12}>{String(index + 1).padStart(2, '0')}　▶</Text>
                <Text numberOfLines={1} style={[s.title, s.info]}>{item.name}</Text>
                <Text numberOfLines={1} style={{ maxWidth: '40%' }} size={12}>{item.singer}</Text>
              </TouchableOpacity>
            )} />
        </> : null}
        {frequent.length ? <>
          <Text style={[s.title, { marginTop: 18 }]} size={18}>常听歌单</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {frequent.map(id => <View key={id}>{button(names.get(id) ?? '', () => { open(id) })}</View>)}
          </View>
        </> : null}
        <View style={s.row}>
          <Text size={18} style={[s.title, s.info]}>音乐库</Text>
          {!editing ? button(grid ? '列表' : '网格', () => { change(old => ({ grid: !old.grid })) }) : null}
          {button(editing ? '完成' : '整理', () => { edit(!editing) })}
        </View>
      </View>}
      renderItem={({ item: id, index }) => {
        const pinned = data.pinned.includes(id)
        const blocked = (i: number) => !ordered[i] || data.pinned.includes(ordered[i]) !== pinned
        return (
          <View style={[s.card, { backgroundColor: tint, maxWidth: grid ? '48%' : '100%' }]}>
            <TouchableOpacity style={[s.info, { minHeight: grid ? 82 : 48, justifyContent: 'center' }]} onPress={() => { open(id) }}>
              {grid || pinned ? <Text color={accent} size={12}>{pinned ? '置顶' : '歌单'}</Text> : null}
              <Text numberOfLines={2} style={s.title}>{names.get(id)}</Text>
            </TouchableOpacity>
            {editing ? <>
              {button(pinned ? '取消置顶' : '置顶', () => {
                change(old => ({ pinned: pinned ? old.pinned.filter(key => key !== id) : [id, ...old.pinned] }))
              })}
              {button('上移', () => { move(index, -1) }, blocked(index - 1))}
              {button('下移', () => { move(index, 1) }, blocked(index + 1))}
            </> : null}
          </View>
        )
      }} />
  )
}

const s = StyleSheet.create({
  title: { fontWeight: '600', marginVertical: 5 },
  info: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54 },
  hero: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 24, marginVertical: 6 },
  art: { width: 72, height: 72, borderRadius: 16, marginRight: 14 },
  recent: { padding: 12, borderRadius: 14, marginBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  card: { flex: 1, flexDirection: 'row', alignItems: 'center', margin: 3, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 16 },
  btn: { paddingHorizontal: 8, minHeight: 46, justifyContent: 'center', alignItems: 'center' },
})
