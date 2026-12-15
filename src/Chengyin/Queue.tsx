import { useEffect, useState } from 'react'
import { FlatList, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import player from '@/store/player/state'
import { removeTempPlayList } from '@/core/player/tempPlayList'
import { change, useLibrary } from './library'

export default function Queue() {
  const theme = useTheme()
  const [items, setItems] = useState(() => [...player.tempPlayList])
  const prefs = useLibrary()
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
    <FlatList style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18 }} data={items}
      keyExtractor={(_, index) => String(index)}
      ListHeaderComponent={<View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
          {button(prefs.tint ? '封面取色 · 开' : '封面取色 · 关', () => { change(old => ({ tint: !old.tint })) })}
          {button(prefs.motion ? '减少动效 · 关' : '减少动效 · 开', () => { change(old => ({ motion: !old.motion })) })}
        </View>
        <Text size={18} style={{ marginVertical: 10 }}>接下来播放 · {items.length}</Text>
      </View>}
      ListEmptyComponent={<Text color={theme['c-font-label']}>打开歌曲菜单，选择「下一首播放」或「追加到队尾」。队列播完后将回到原列表。</Text>}
      renderItem={({ item, index }) => {
        const song = 'progress' in item.musicInfo ? item.musicInfo.metadata.musicInfo : item.musicInfo
        return (
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 5 }}>
            <Text color={theme['c-font-label']} style={{ width: 32 }}>{index + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1}>{song.name}</Text>
              <Text color={theme['c-font-label']} size={12} numberOfLines={1}>{song.singer}</Text>
            </View>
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
      }} />
  )
}
