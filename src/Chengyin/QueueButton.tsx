import { ToastProvider } from './notice'
import { Sheet } from './ui'
import { Button } from './gluestack'
import { SongMenuHost } from './SongMenu'
import Glyph from './Glyph'
import { memo, useState } from 'react'
import { View } from 'react-native'
import { Label } from './Controls'
import { useTheme } from '@/store/theme/hook'
import Queue from './Queue'

function QueueButton({ card, compact, count }: { count?:number, card?: boolean, compact?: boolean }) {
  const [visible, setVisible] = useState(false)
  const theme = useTheme()
  const [ready,setReady]=useState(false)
  const close = () => { setVisible(false);setReady(false) }
  return (
    <>
      <Button accessibilityRole="button" accessibilityLabel="播放队列" onPress={() => { setVisible(true) }}
        style={({pressed})=>({ minWidth:44,minHeight:48,paddingVertical:card?12:0,gap:4,opacity:pressed?0.62:1,alignItems:"center",justifyContent:"center" })}>
        <View style={card?{alignItems:'center',justifyContent:'center',width:32,height:32}:undefined}>
          <Glyph name="list" size={card?22:20} color={theme['c-font']}/>
        </View>
        {!compact && <Label bold size={14}>{card?'播放队列':'队列'}</Label>}
        {card && <Label muted size={12}>{count} 首</Label>}
      </Button>
      {visible ? <Sheet close={close} queue ready={ready}>
            <ToastProvider><SongMenuHost queue><Queue close={close} onReady={setReady} /></SongMenuHost></ToastProvider>
      </Sheet> : null}
    </>
  )
}

export default memo(QueueButton)
