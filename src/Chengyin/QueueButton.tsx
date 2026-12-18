import { ToastProvider } from './notice'
import { Sheet } from './ui'
import { Button } from './gluestack'
import { SongMenuHost } from './SongMenu'
import Glyph from './Glyph'
import { useState } from 'react'
import { View } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import Queue from './Queue'

export default function QueueButton({ card, compact, count }: { count?:number, card?: boolean, compact?: boolean }) {
  const [visible, setVisible] = useState(false)
  const theme = useTheme()
  const close = () => { setVisible(false) }
  return (
    <>
      <Button accessibilityRole="button" accessibilityLabel="播放队列" onPress={() => { setVisible(true) }}
        style={{ minWidth: 44, minHeight: 48, paddingVertical: card ? 16 : 0, gap: card ? 8 : 4, alignItems: 'center', justifyContent: 'center' }}>
        <Glyph name="list" size={card ? 23 : 20} color={theme[card ? 'c-primary' : 'c-font-label']} />
        {!compact && <Text size={14}>{card ? '播放队列' : '队列'}</Text>}
        {card && <Text size={12} color={theme['c-font-label']}>{count}</Text>}
      </Button>
      {visible ? <Sheet close={close} queue>
            <ToastProvider><SongMenuHost><Queue close={close} /></SongMenuHost></ToastProvider>
      </Sheet> : null}
    </>
  )
}
