import { useRef } from 'react'
import { View, type GestureResponderEvent } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { progressAt } from './logic'

interface Props {
  neutral?: boolean
  duration: number
  position: number
  dragging: boolean
  preview: (value: number | null) => void
  commit: (value: number) => void
}

export default function SeekBar({ neutral, duration, position, dragging, preview, commit }: Props) {
  const t = useTheme()
  const ink = neutral ? t['c-font'] : t['c-primary']
  const width = useRef(0)
  const point = (event: GestureResponderEvent) => progressAt(event.nativeEvent.locationX, width.current, duration)
  const percent = duration > 0 ? Math.min(100, Math.max(0, position / duration * 100)) : 0
  const fill = (percent + '%') as `${number}%`
  const radius = dragging ? 8 : 6
  return <View accessible accessibilityRole="adjustable" accessibilityLabel="播放进度"
    accessibilityValue={{ min: 0, max: Math.ceil(duration), now: Math.round(position) }}
    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
    onAccessibilityAction={({ nativeEvent }) => {
      if (duration > 0) commit(Math.max(0, Math.min(duration, position + (nativeEvent.actionName === 'increment' ? 10 : -10))))
    }}
    onLayout={e => { width.current = e.nativeEvent.layout.width }}
    onStartShouldSetResponder={() => duration > 0 && width.current > 0}
    onResponderGrant={e => preview(point(e))}
    onResponderMove={e => preview(point(e))}
    onResponderRelease={e => commit(point(e))}
    onResponderTerminate={() => preview(null)}
    style={{ height: 44, justifyContent: 'center' }}>
    <View pointerEvents="none" style={{ height: dragging ? 5 : 3, borderRadius: 3, backgroundColor: neutral ? (t.isDark?'#ffffff33':'#00000024') : t['c-border-background'], justifyContent: 'center' }}>
      <View style={{ width: fill, height: '100%', borderRadius: 3, backgroundColor: ink }} />
      <View style={{ position: 'absolute', left: fill, marginLeft: -radius, width: radius*2, height: radius*2, borderRadius: radius, backgroundColor: ink }} />
    </View>
  </View>
}
