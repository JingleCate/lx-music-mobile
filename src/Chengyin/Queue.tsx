import SongRow from './SongRow'
import { usePlayInfo, usePlayerMusicInfo } from '@/store/player/hook'
import { getList } from '@/core/player/playInfo'
import { playSelection } from './playback'
import { useEffect, useMemo, useState } from 'react'
import { FlatList, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import player from '@/store/player/state'
import { moveTempToFront, removeTempPlayList } from '@/core/player/tempPlayList'

export default function Queue() {
  const theme = useTheme()
  const { playerListId } = usePlayInfo()
  const current = usePlayerMusicInfo()
  const [songs, setSongs] = useState<Array<LX.Music.MusicInfo | LX.Download.ListItem>>(() => getList(playerListId))
  useEffect(() => {
    const refresh = (ids?: string[]) => {
      if (ids && playerListId && !ids.includes(playerListId)) return
      setSongs(getList(playerListId).slice())
    }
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
  const rows = useMemo(() => [
    ...items.map(item => ({ kind: 'later' as const, item })),
    ...songs.map(item => ({ kind: 'song' as const, item })),
  ], [items, songs])
  const button = (name: string, onPress: () => void) => (
    <TouchableOpacity accessibilityRole="button" style={{ padding: 10, minHeight: 46, justifyContent: 'center' }} onPress={onPress}>
      <Text size={14} color={theme['c-primary-font-active']}>{name}</Text>
    </TouchableOpacity>
  )
  return (
    <FlatList style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18 }} data={rows} initialNumToRender={10} maxToRenderPerBatch={8} windowSize={7}
      keyExtractor={(row, index) => row.kind === 'song' ? 'song-' + row.item.id + '-' + (index - items.length) : 'later-' + row.item.musicInfo.id + '-' + index}
      ListHeaderComponent={<View>
        {current.id ? <Text numberOfLines={1} color={theme['c-primary-font-active']}>正在播放 · {current.name}</Text> : null}
        {items.length ? <Text size={15} style={{ marginVertical: 12 }}>稍后播放 · {items.length}</Text> : null}
      </View>}
      ListEmptyComponent={!current.id ? <Text color={theme['c-font-label']}>队列为空</Text> : null}
      renderItem={({ item: row, index }) => {
        if (row.kind === 'song') {
          const item = row.item
          const song = 'progress' in item ? item.metadata.musicInfo : item
          return <View>
            {index === items.length ? <Text size={15} style={{ marginVertical: 12 }}>当前列表 · {songs.length}</Text> : null}
            <SongRow item={song} queue active={current.id === song.id}
              onPlay={() => { if (playerListId) void playSelection(playerListId, item.id) }} />
          </View>
        }
        const item = row.item
        const song = 'progress' in item.musicInfo ? item.musicInfo.metadata.musicInfo : item.musicInfo
        return (
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 5 }}>
            <Text color={theme['c-font-label']} style={{ width: 32 }}>{index + 1}</Text>
            <View style={{flex:1}}><SongRow item={song} queue /></View>
            {index > 0 ? button('置顶', () => {
              moveTempToFront(item)
            }) : null}
            {button('移除', () => {
              const current = player.tempPlayList.indexOf(item)
              if (current >= 0) removeTempPlayList(current)
            })}
          </View>
        )
      }} />
  )
}
