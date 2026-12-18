import { ToastProvider } from './notice'
import { Sheet } from './ui'
import { Button } from './gluestack'
import { SongMenuHost } from './SongMenu'
import Glyph from './Glyph'
import { useState } from 'react'
import { View } from 'react-native'
import { Label } from './Controls'
import { useTheme } from '@/store/theme/hook'
import Queue from './Queue'

export default function QueueButton({ card, compact, count }: { count?:number, card?: boolean, compact?: boolean }) {
  const [visible, setVisible] = useState(false)
  const theme = useTheme()
  const close = () => { setVisible(false) }
  return (
    <>
      <Button accessibilityRole="button" accessibilityLabel="播放队列" onPress={() => { setVisible(true) }}
        style={({pressed})=>({ minWidth:44,minHeight:48,paddingVertical:card?14:0,gap:5,opacity:pressed?0.62:1,alignItems:"center",justifyContent:"center" })}>
        <View style={card?{alignItems:'center',justifyContent:'center',width:42,height:42,borderRadius:21,backgroundColor:theme['c-primary-alpha-800'],marginBottom:4}:undefined}>
          <Glyph name="list" size={card?21:20} color={theme[card?'c-primary-font-active':'c-font']}/>
        </View>
        {!compact && <Label bold size={14}>{card?'播放队列':'队列'}</Label>}
        {card && <Label muted size={12}>{count} 首</Label>}
      </Button>
      {visible ? <Sheet close={close} queue>
            <ToastProvider><SongMenuHost><Queue close={close} /></SongMenuHost></ToastProvider>
      </Sheet> : null}
    </>
  )
}
