import { Page } from './Entrance'
import { dockOverlap } from './design'
import { platforms } from './library'
import { FieldInput, Button } from './gluestack'
import { useEffect, useMemo, useState } from 'react'
import { View, FlatList, BackHandler } from 'react-native'
import { getSearchHistory, addHistoryWord, clearHistoryList } from '@/core/search/search'
import { useSettingValue } from '@/store/setting/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { type ListInfoItem } from '@/store/search/songlist/state'
import { useSearchResults } from './useSearchResults'
import { usePlaying } from './usePlaying'
import { playSelection } from './playback'
import { surfaceColor, space, panel } from './design'
import { ListStatus, Label, Art, row, Action } from './Controls'
import Glyph from './Glyph'
import SongRow from './SongRow'
import Discover from './Discover'

type Source = import('./library').Model['platform']
const categories = ['歌曲','歌手','专辑','歌单'] as const
export type Category = typeof categories[number]
type Song = LX.Music.MusicInfoOnline
type Group = { title: string, tracks: Song[] }
type Item = Song | ListInfoItem | Group
interface Props {
  query: string
  type: (value: string) => void
  source: Source
  kind: Category
  classify: (value: Category) => void
}
export default function Search({query, type, source, kind, classify}: Props) {
  const theme = useTheme()
  const surface = surfaceColor(theme.isDark)
  const between = { ...row, justifyContent: 'space-between' as const }
  const music = usePlayerMusicInfo()
  const playing = usePlaying()
  const [history, remember] = useState<string[]>([])
  const logSearch = useSettingValue('search.isShowHistorySearch')
  useEffect(() => {
    let live = true
    if (logSearch) void getSearchHistory().then(items => { if (live) remember([...items]) })
    else remember([])
    return () => { live = false }
  }, [logSearch])
  const save = () => { if (logSearch) void addHistoryWord(query.trim()).then(getSearchHistory).then(items => remember([...items])) }
  const [focused, focus] = useState(false)

  const [detail, select] = useState<ListInfoItem>()
  const [group, expand] = useState<Group>()
  useEffect(() => {
    if (!group) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { expand(undefined); return true })
    return () => sub.remove()
  }, [group])
  const { results, collections, hint, more, next, loading, failed } = useSearchResults(query, source, kind === '歌单')
  useEffect(() => { expand(undefined) }, [kind, query, source])
  const data = useMemo<Item[]>(() => {
    if (kind === '歌单') return collections
    if (kind === '歌曲') return results
    if (group) return group.tracks
    const groups = new Map<string, Group>()
    for (const song of results) {
      const title = kind === '歌手' ? song.singer : song.meta.albumName
      if (!title) continue
      const key = kind === '歌手' ? title : title + '/' + song.singer
      const item = groups.get(key) ?? { title, tracks: [] }
      item.tracks.push(song)
      groups.set(key, item)
    }
    return [...groups.values()]
  }, [kind, results, collections, group])
  if (detail) return <Page depth={2}><Discover initial={detail} back={() => select(undefined)} /></Page>
  const header = <>
    <View style={[row, { ...panel(theme.isDark),width:'100%',borderRadius:18,borderWidth:1.5,borderColor:focused?theme['c-primary']:panel(theme.isDark).borderColor,paddingHorizontal:14 }]}>
      <Glyph name="search" size={19} color={theme['c-font-label']} />
      <FieldInput accessibilityLabel={'搜索' + kind} onFocus={() => focus(true)} onBlur={() => focus(false)} value={query} onSubmitEditing={save} onChangeText={type} placeholder={'搜索' + platforms.find(([id])=>id===source)?.[1] + kind} placeholderTextColor={theme['c-font-label']} returnKeyType="search" style={{ flex: 1, height: 48, color: theme['c-font'], paddingHorizontal: 10 }} />
      {!!query && <Action title="清空" icon="x" press={() => type('')} />}
    </View>
    <View style={[between,{marginTop:10,marginBottom:18}]}>
      {categories.map(value => <Button key={value} accessibilityRole="tab" accessibilityState={{selected:kind === value}} style={{minHeight:44,justifyContent:'center',alignItems:'center',flex:1}} onPress={() => classify(value)}>
        <Label active={kind === value} bold={kind === value} muted>{value}</Label>
        <View style={{position:"absolute",bottom:1,width:18,height:3,borderRadius:2,backgroundColor:kind===value?theme["c-primary"]:"transparent"}}/>
      </Button>)}
    </View>
    {!!query.trim() && focused && logSearch && <View style={[row,{flexWrap:'wrap',gap:8}]}>
      {history.filter(h=>h!==query && h.toLowerCase().includes(query.trim().toLowerCase())).slice(0,4).map(h=>
        <Button key={h} onPress={()=>type(h)} style={{padding:10,borderRadius:16,backgroundColor:surface}}><Label>{h}</Label></Button>)}
    </View>}
    {!query.trim() && <>
      {(!logSearch || !history.length) && !focused && <View style={{alignItems:'center',paddingTop:56,opacity:0.32}}>
        <Glyph name="search" color={theme['c-font-label']} size={46}/>
      </View>}
      {logSearch && !!history.length && <><View style={between}><Label size={19} bold>搜索历史</Label><Action icon="trash-2" title="清空搜索历史" press={() => { clearHistoryList(); remember([]) }} /></View>
      <View style={[row,{flexWrap:'wrap',gap:10}]}>{history.slice(0,10).map(word => <Button key={word} onPress={() => type(word)} style={{ paddingHorizontal:14,paddingVertical:9,backgroundColor:surface,borderRadius:22 }}><Label>{word}</Label></Button>)}</View></>}
    </>}

    {group && <View style={row}><Action title="返回分组" icon="chevron-left" press={() => expand(undefined)} /><Label bold>{group.title}</Label></View>}
  </>
  return <Page depth={group?1:0}><FlatList<Item> data={data} ListHeaderComponent={header} contentContainerStyle={{padding:space.page,paddingBottom:space.page+dockOverlap}}
    keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" keyExtractor={(item,i) => ('title' in item ? item.title : item.id) + ':' + i}
    ListEmptyComponent={!query.trim() ? null : <ListStatus busy={loading} icon={failed ? 'cloud-offline-outline' : 'search'} message={loading ? '正在搜索' : failed ? hint : '没有匹配结果'} />}
    ListFooterComponent={!group && (more || failed) ? <Button disabled={loading} onPress={next} style={{alignItems:'center',padding:20}}>
      <Label active>{loading ? '加载中…' : failed ? '重新加载' : '加载更多'}</Label>
    </Button> : null}
    renderItem={({item}) => {
      if ('meta' in item) return <SongRow item={item} active={music.id === item.id} playing={playing} onPlay={() => {
        save()
        void playSelection('search:' + query, item.id, group?.tracks ?? results)
      }} />
      const grouped = 'tracks' in item
      return <Button style={({pressed}) => [row,{gap:12,minHeight:66,opacity:pressed?0.55:1}]} onPress={() => {
        save()
        if (grouped) expand(item)
        else select(item)
      }}>
        <Art url={grouped ? item.tracks[0].meta.picUrl : item.img} />
        <View style={{flex:1,gap:4}}><Label bold>{grouped ? item.title : item.name}</Label>
          <Label muted size={12}>{grouped ? item.tracks.length + ' 首匹配歌曲' : item.author}</Label></View>
        <Glyph name="chevron-right" size={18} color={theme['c-font-label']} />
      </Button>
    }} /></Page>
}
