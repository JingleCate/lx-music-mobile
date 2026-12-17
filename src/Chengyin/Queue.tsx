import SongMenu from './SongMenu'
import { Art, Label, row } from './Controls'
function Track({ song, active }: { song: LX.Music.MusicInfo, active?: boolean }) {
  const quality = song.source === 'local' ? '本地' : song.meta.qualitys?.map(q => q.type).find(q => q.startsWith('flac')) ?? song.meta.qualitys?.[0]?.type
  return <View style={[row, { flex: 1, gap: 10, paddingVertical: 7 }]}>
    <Art size={44} url={song.meta.picUrl} />
    <View style={{ flex: 1, gap: 4 }}>
      <Label active={active} bold>{song.name}</Label>
      <Label muted size={12}>{[song.singer, song.source === 'local' ? '本地' : quality ? '可选 ' + (quality.startsWith('flac') ? '无损' : quality) : ''].filter(Boolean).join(' · ')}</Label>
    </View>
    <Label muted size={12}>{song.interval}</Label>
  </View>
}
import { usePlayInfo, usePlayerMusicInfo } from '@/store/player/hook'
import { getList } from '@/core/player/playInfo'
import { playListById } from '@/core/player/player'
import { toast } from '@/utils/tools'
import { useEffect, useState } from 'react'
import { FlatList, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import player from '@/store/player/state'
import { removeTempPlayList } from '@/core/player/tempPlayList'

export default function Queue() {
  const theme = useTheme()
  const { playerListId } = usePlayInfo()
  const current = usePlayerMusicInfo()
  const [songs, setSongs] = useState<Array<LX.Music.MusicInfo | LX.Download.ListItem>>(() => getList(playerListId))
  useEffect(() => {
    const refresh = () => { setSongs(getList(playerListId).slice()) }
    refresh()
    global.app_event.on('myListMusicUpdate', refresh)
    return () => { global.app_event.off('myListMusicUpdate', refresh) }
  }, [playerListId])
  const [items, setItems] = useState(() => [...player.tempPlayList])
  useEffect(() => {
    const update = () => { setItems([...player.tempPlayList]) }
    update()
    global.state_event.on('playTempPlayListChanged', update)
    return () => { global.state_event.off('playTempPlayListChanged', update) }
  }, [])
  const button = (name: string, onPress: () => void) => (
    <TouchableOpacity accessibilityRole="button" style={{ padding: 10, minHeight: 46, justifyContent: 'center' }} onPress={onPress}>
      <Text size={14} color={theme['c-primary-font-active']}>{name}</Text>
    </TouchableOpacity>
  )
  return (
    <FlatList style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18 }} data={songs}
      keyExtractor={(_, index) => String(index)}
      ListHeaderComponent={<View>
        {current.id ? <Text numberOfLines={1} color={theme['c-primary-font-active']}>正在播放 · {current.name}</Text> : null}
        {items.length ? <Text size={15} style={{ marginVertical: 12 }}>稍后播放 · {items.length}</Text> : null}
        {items.map((item, index) => {
        const song = 'progress' in item.musicInfo ? item.musicInfo.metadata.musicInfo : item.musicInfo
        return (
          <View key={index} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 5 }}>
            <Text color={theme['c-font-label']} style={{ width: 32 }}>{index + 1}</Text>
            <Track song={song} /><SongMenu song={song} />
            {index > 0 ? button('置顶', () => {
              const current = player.tempPlayList.indexOf(item)
              if (current < 1) return
              player.tempPlayList.splice(current, 1)
              player.tempPlayList.unshift(item)
              global.state_event.playTempPlayListChanged({ ...player.tempPlayList })
            }) : null}
            {button('移除', () => {
              const current = player.tempPlayList.indexOf(item)
              if (current >= 0) removeTempPlayList(current)
            })}
          </View>
        )
        })}
        {songs.length ? <Text size={15} style={{ marginVertical: 12 }}>当前列表 · {songs.length}</Text> : null}
      </View>}
      ListEmptyComponent={!items.length && !current.id ? <Text color={theme['c-font-label']}>队列为空</Text> : null}
      renderItem={({ item }) => {
        const song = 'progress' in item ? item.metadata.musicInfo : item
        return (
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: current.id === song.id }}
            style={{ minHeight: 54, justifyContent: 'center' }}
            onPress={() => {
              if (playerListId) void playListById(playerListId, item.id).catch(() => { toast('无法播放这首歌') })
            }}>
            <View style={row}><Track song={song} active={current.id === song.id} /><SongMenu song={song} /></View>
          </TouchableOpacity>
        )
      }} />
  )
}
