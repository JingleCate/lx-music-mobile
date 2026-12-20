import { LibraryFocus } from './LibraryFocus'
import { Page, RetainedPage } from './Entrance'
import { dockOverlap } from './design'
import { getList as getHotSearch } from '@/core/hotSearch'
import { platforms, useLibraryValue } from './library'
import { FieldInput, Button } from './gluestack'
import { useContext, useEffect, useMemo, useState } from 'react'
import { View, FlatList, BackHandler } from 'react-native'
import { getSearchHistory, addHistoryWord, removeHistoryWord, clearHistoryList } from '@/core/search/search'
import { useSettingValue } from '@/store/setting/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { type ListInfoItem } from '@/store/search/songlist/state'
import { useSearchResults } from './useSearchResults'
import { usePlaying } from './usePlaying'
import { playSelection } from './playback'
import { secondary, surfaceColor, space, panel } from './design'
import { ListStatus, Label, Art, row, Action } from './Controls'
import Glyph from './Glyph'
import SongRow, { matchText } from './SongRow'
import Collection from './Collection'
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
  const active=useContext(LibraryFocus)
  const theme = useTheme()
  const surface = surfaceColor(theme.isDark)
  const between = { ...row, justifyContent: 'space-between' as const }
  const music = usePlayerMusicInfo()
  const playing = usePlaying()
  const [history, remember] = useState<string[]>([])
  const showHot=useLibraryValue('hotSearch') ?? true
  const [hot,setHot]=useState<string[]>([])
  const browse=active && showHot && !query.trim()
  useEffect(()=>{
    if(!browse)return
    let live=true
    void getHotSearch(source).then(words=>{
      if(live)setHot([...new Set(words.map(word=>word.trim()).filter(Boolean))].slice(0,8))
    }).catch(()=>{if(live)setHot([])})
    return ()=>{live=false}
  },[browse,source])
  const logSearch = useSettingValue('search.isShowHistorySearch')
  useEffect(() => {
    let live = true
    if (logSearch) void getSearchHistory().then(items => { if (live) remember([...items]) })
    else remember([])
    return () => { live = false }
  }, [logSearch])
  const remove = async(word:string) => {
    const current=await getSearchHistory()
    const index=current.indexOf(word)
    if(index>=0)removeHistoryWord(index)
    remember([...current])
  }
  const save = () => { if (logSearch) void addHistoryWord(query.trim()).then(getSearchHistory).then(items => remember([...items])) }
  const [focused, focus] = useState(false)

  const [detail, select] = useState<ListInfoItem>()
  const [group, expand] = useState<Group>()
  useEffect(() => {
    if (!active || !group) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { expand(undefined); return true })
    return () => sub.remove()
  }, [active,group])
  const { results, collections, hint, more, next, loading, failed } = useSearchResults(query, source, kind === '歌单')
  useEffect(() => { expand(undefined) }, [kind, query, source])
  const data = useMemo<Item[]>(() => {
    if (kind === '歌单') return collections
    if (kind === '歌曲') return results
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
  }, [kind, results, collections])
  const term=query.trim().toLowerCase()
  const candidates=focused && term && !group ? [
    ...(logSearch?history:[]),
    ...results.slice(0,8).flatMap(item=>[item.name,item.singer,item.meta.albumName]),
    ...collections.slice(0,8).map(item=>item.name),
  ]:[]
  const suggestions=Array.from(new Set(candidates)).filter((h):h is string=>
    !!h && h.toLowerCase()!==term && h.toLowerCase().includes(term)
  ).slice(0,4)
  const header = (group?:Group) => <>
    <View style={[row, { ...panel(theme.isDark),width:'100%',borderRadius:16,borderWidth:1.5,borderColor:focused?theme['c-primary']:panel(theme.isDark).borderColor,paddingHorizontal:12 }]}>
      <Glyph name="search" size={20} color={secondary(theme.isDark)} />
      <FieldInput accessibilityLabel={'搜索' + kind} onFocus={() => focus(true)} onBlur={() => focus(false)} value={query} onSubmitEditing={save} onChangeText={type} placeholder={'搜索' + platforms.find(([id])=>id===source)?.[1] + kind} placeholderTextColor={secondary(theme.isDark)} returnKeyType="search" style={{ flex: 1, height: 48, color: theme['c-font'], paddingHorizontal: 12 }} />
      {!!query && <Action title="清空" icon="x" press={() => type('')} />}
    </View>
    <View style={[between,{marginTop:8,marginBottom:16}]}>
      {categories.map(value => <Button key={value} accessibilityRole="tab" accessibilityState={{selected:kind === value}} style={{minHeight:44,justifyContent:'center',alignItems:'center',flex:1}} onPress={() => classify(value)}>
        <Label active={kind === value} bold={kind === value} muted>{value}</Label>
        <View style={{position:"absolute",bottom:1,width:18,height:3,borderRadius:2,backgroundColor:kind===value?theme["c-primary"]:"transparent"}}/>
      </Button>)}
    </View>
    {!!suggestions.length && <View style={[row,{flexWrap:'wrap',gap:8}]}>
      {suggestions.map(h=>
        <Button key={h} onPress={()=>type(h)} style={{maxWidth:"100%",padding:12,borderRadius:12,backgroundColor:surface}}><Label>{matchText(h,query,theme['c-primary-font-active'])}</Label></Button>)}
    </View>}
    {!query.trim() && <>
      {logSearch && !!history.length && <><View style={between}><Label size={19} bold>搜索历史</Label><Action icon="trash-2" title="清空搜索历史" press={() => { clearHistoryList(); remember([]) }} /></View>
      <View style={[row,{flexWrap:'wrap',gap:8}]}>{history.slice(0,10).map(word => <View key={word} style={[row,{maxWidth:'100%',borderRadius:12,backgroundColor:surface}]}>
        <Button onPress={()=>type(word)} style={{flexShrink:1,paddingLeft:12,minHeight:44,justifyContent:'center'}}><Label size={14}>{word}</Label></Button>
        <Action icon="x" title={'删除搜索记录 '+word} size={15} press={()=>{void remove(word)}}/>
      </View>)}</View></>}
      {showHot && !!hot.length && <View style={{marginTop:logSearch && history.length?24:4}}>
        <Label size={19} bold>热门搜索</Label>
        <View style={[row,{flexWrap:'wrap',marginTop:8}]}>
          {hot.map((word,i)=><Button key={word} onPress={()=>type(word)}
            style={({pressed})=>[row,{width:'50%',paddingRight:12,minHeight:48,gap:8,opacity:pressed?0.6:1}]}>
            <Label size={13} numeric active={i<3} muted>{String(i+1).padStart(2,'0')}</Label>
            <View style={{flex:1}}><Label>{word}</Label></View>
          </Button>)}
        </View>
      </View>}
      {(!logSearch || !history.length) && (!showHot || !hot.length) &&
        <View style={{marginTop:32,alignItems:'center'}}><Label muted size={14}>输入关键词，搜索歌曲、歌手、专辑或歌单</Label></View>}
    </>}

    {group && <View style={row}><Action title="返回分组" icon="chevron-left" press={() => expand(undefined)} /><Label bold>{group.title}</Label></View>}
  </>
  const list = (group?:Group) => <FlatList<Item> data={group?.tracks ?? data} ListHeaderComponent={header(group)} contentContainerStyle={{padding:space.page,paddingBottom:space.page+dockOverlap}}
    keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" keyExtractor={(item,i) => ('title' in item ? item.title : item.id) + ':' + i}
    ListEmptyComponent={!query.trim() ? null : loading ? <View accessible accessibilityLabel="正在搜索" accessibilityLiveRegion="polite">
        {[0,1,2,3].map(i=><View key={i} style={[row,{height:64,gap:12,opacity:1-i*0.16}]}>
          <View style={{width:44,height:44,borderRadius:8,backgroundColor:theme['c-border-background']}}/>
          <View style={{flex:1,gap:8}}>{[0,1].map(j=><View key={j} style={{height:j?10:14,width:j?'42%':i%2?'60%':'72%',borderRadius:4,backgroundColor:theme['c-border-background']}}/>)}</View>
        </View>)}
      </View> : <ListStatus busy={false} icon={failed ? 'cloud-offline-outline' : 'search'} message={loading ? '正在搜索' : failed ? hint : '没有匹配结果'} />}
    onEndReachedThreshold={0.55}
    onEndReached={active && !group && !detail && more && !failed && !loading ? next:undefined}
    ListFooterComponent={!group && (loading || failed) ? <Button disabled={loading} onPress={next} style={{alignItems:'center',padding:20}}>
      <Label active>{loading ? '加载中…' : '重新加载'}</Label>
    </Button> : null}
    renderItem={({item}) => {
      if ('meta' in item) return <SongRow query={query} item={item} active={music.id === item.id} playing={playing} onPlay={() => {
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
        <View style={{flex:1,gap:4}}><Label bold>{matchText(grouped ? item.title : item.name,query,theme['c-primary-font-active'])}</Label>
          <Label muted size={12}>{grouped ? item.tracks.length + ' 首匹配歌曲' : item.author}</Label></View>
        <Glyph name="chevron-right" size={18} color={secondary(theme.isDark)} />
      </Button>
    }} />
  return <Page depth={detail?2:group?1:0}>
    <RetainedPage hidden={!!detail || !!group}>{list()}</RetainedPage>
    {group && <Collection info={{name:group.title,id:kind+group.title,img:group.tracks[0]?.meta.picUrl??undefined,
      author:kind==='专辑'?group.tracks[0]?.singer:'歌手 · 匹配歌曲',
      desc:kind==='歌手'?[...new Set(group.tracks.map(song=>song.meta.albumName).filter(Boolean))].slice(0,5).join(' · '):'专辑 · 匹配歌曲'}}
      tracks={group.tracks} back={()=>expand(undefined)}
      play={(song,batch)=>{save();void playSelection(kind+':'+group.title,song.id,batch??group.tracks)}}/>}
    {detail && <Discover initial={detail} back={()=>select(undefined)}/>}
  </Page>
}
