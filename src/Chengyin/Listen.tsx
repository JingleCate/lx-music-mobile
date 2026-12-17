import { FieldInput, Button } from './gluestack'
import { usePlaying } from './usePlaying'
import { useState } from 'react'
import { View } from 'react-native'
import { createList } from '@/core/list'
import { useTheme } from '@/store/theme/hook'
import { useMyList } from '@/store/list/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useNotice } from './notice'
import { type Entry } from './library'
import { Label, Art, Action, row } from './Controls'
import { surfaceColor, radius, textSize } from './design'
import Glyph from './Glyph'
import QueueButton from './QueueButton'

export default function Listen({ list, select, recent, openPlayer, toggle }: {
  list: string, select: (id: string) => void, recent: Entry[], openPlayer: () => void, toggle: () => void
}) {
  const toast = useNotice()
  const theme = useTheme()
  const surface = surfaceColor(theme.isDark)
  const music = usePlayerMusicInfo()
  const playing = usePlaying()
  const lists = useMyList()
  const [name, rename] = useState('')
  const [creating, create] = useState(false)
  const between = { ...row, justifyContent: 'space-between' as const }
  const heading = (title: string) => <View style={{marginTop:20,marginBottom:9}}><Label size={textSize.section} bold>{title}</Label></View>
  return <>

    <Button onPress={() => { if (music.id) openPlayer(); else toggle() }}>
      <Art wide url={music.pic} />
      <View style={[between, { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 18, backgroundColor: 'rgba(0,0,0,0.42)', borderBottomLeftRadius: 22, borderBottomRightRadius: 22 }]}>
        <View style={{ flex: 1, gap: 5 }}>
          <Label white size={25} bold>{music.name || recent[0]?.name || '搜索歌曲'}</Label>
          {!!(music.singer || recent[0]?.singer) && <Label white size={13}>{music.singer || recent[0]?.singer}</Label>}
        </View>
        <View style={{ borderRadius: 30, backgroundColor: surface }}><Action icon={playing ? 'pause' : music.id || recent.length ? 'play' : 'search'} title={playing ? '暂停' : '播放'} press={toggle} active /></View>
      </View>
    </Button>

    <View style={[between,{marginBottom:12,marginTop:14}]}><Label size={24} bold>我的音乐</Label><Action icon={creating ? 'x' : 'plus'} title="新建歌单" press={() => create(!creating)} /></View>
    {creating && <View style={[row,{marginBottom:12}]}><FieldInput placeholder="歌单名称" placeholderTextColor={theme['c-font-label']} style={{flex:1,color:theme['c-font'],height:48}} value={name} onChangeText={rename} /><Button onPress={() => {
      if (!name.trim()) return
      const id = 'userlist_' + Date.now()
      void createList({name:name.trim(), id}).then(() => { rename(''); create(false); select(id) }).catch(() => toast('创建失败'))
    }}><Label active>创建</Label></Button></View>}
    <View style={[row, { gap: 10 }]}>
      <Button onPress={() => { if (list !== 'love') { select('love') } }} style={({pressed}) => ({ flex: 1, padding: 18, borderRadius: radius.card, backgroundColor: list === 'love' ? theme['c-primary-alpha-800'] : surface, opacity: pressed ? 0.7 : 1 })}>
        <Glyph name="heart" filled={list === 'love'} size={23} color={theme['c-primary']} /><View style={{ height: 12 }} /><Label bold>我喜欢的音乐</Label>
      </Button>
      <View style={{ flex: 1, borderRadius: radius.card, backgroundColor: surface }}><QueueButton card /></View>
    </View>
    {heading('歌单与记录')}
    <View style={{backgroundColor:surface,borderRadius:18,paddingHorizontal:16}}>
      {[{ id: 'recent', name: '最近播放' }, ...lists.filter(l => l.id !== 'love')].map(l => <Button style={({pressed}) => [row,{gap:12,minHeight:54,opacity:pressed?0.55:1}]} key={l.id} onPress={() => { if (list !== l.id) { select(l.id) } }}><Glyph name={l.id === 'recent' ? 'clock' : 'music'} color={theme[l.id === list ? 'c-primary' : 'c-font-label']} size={19}/><View style={{ flex: 1 }}><Label active={l.id === list}>{l.name}</Label></View>{l.id === list && <Glyph name="check" size={18} color={theme['c-primary']} />}</Button>)}
    </View>
    {heading(list === 'recent' ? '最近播放' : list === 'love' ? '我喜欢的音乐' : lists.find(l => l.id === list)?.name || '歌曲')}
  </>
}
