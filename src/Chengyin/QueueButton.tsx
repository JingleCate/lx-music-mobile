import { ToastProvider } from './notice'
import { Surface, Button } from './gluestack'
import { SongMenuHost } from './SongMenu'
import Glyph from './Glyph'
import { useState } from 'react'
import { View } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import Queue from './Queue'

export default function QueueButton({ card, compact }: { card?: boolean, compact?: boolean }) {
  const [visible, setVisible] = useState(false)
  const theme = useTheme()
  const close = () => { setVisible(false) }
  return (
    <>
      <Button accessibilityRole="button" accessibilityLabel="播放队列" onPress={() => { setVisible(true) }}
        style={{ minWidth: 44, minHeight: 48, padding: card ? 18 : 0, gap: card ? 12 : 4, alignItems: card ? 'flex-start' : 'center', justifyContent: 'center' }}>
        <Glyph name="list" size={card ? 23 : 20} color={theme[card ? 'c-primary' : 'c-font-label']} />
        {!compact && <Text size={14}>{card ? '播放队列' : '队列'}</Text>}
      </Button>
      {visible ? <Surface animationType="slide" onRequestClose={close}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.32)' }}>
          <Button accessibilityLabel="关闭队列" onPress={close} style={{ flex: 1 }} />
          <View style={{ height: '66%', borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: theme['c-content-background'] }}>
            <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginTop: 10, backgroundColor: theme['c-border-background'] }} />
            <View style={{ flexDirection: 'row', paddingLeft: 18, alignItems: 'center', justifyContent: 'space-between' }}>
              <Text size={18}>播放队列</Text>
              <Button accessibilityRole="button" accessibilityLabel="关闭队列" onPress={close} style={{ padding: 16 }}><Glyph name="x" size={20} color={theme['c-font-label']} /></Button>
            </View>
            <ToastProvider><SongMenuHost><Queue /></SongMenuHost></ToastProvider>
          </View>
        </View>
      </Surface> : null}
    </>
  )
}
