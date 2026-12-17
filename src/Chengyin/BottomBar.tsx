import { Button } from './gluestack'
import { usePlaying } from './usePlaying'
import { View } from 'react-native'
import { usePlayerMusicInfo, useStatusText } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { useKeyboard } from '@/utils/hooks'
import { togglePlay } from './playback'
import { Label, row, Action, Art } from './Controls'
import { surfaceColor, radius } from './design'
import QueueButton from './QueueButton'
import Glyph from './Glyph'
const tabs = [['home','聆听'],['search','搜索'],['book-open','音乐库'],['sliders','设置']]

export default function BottomBar({ tab, go, openPlayer }: {
  tab: number, go: (index: number) => void, openPlayer: () => void
}) {
  const { keyboardShown } = useKeyboard()
  const theme = useTheme()
  const music = usePlayerMusicInfo()
  const playing = usePlaying()
  const status = useStatusText()
  const surface = surfaceColor(theme.isDark)
  return <>
    {!keyboardShown && <>
      {tab !== 3 && !!music.id && <View style={[row, { marginHorizontal: 12, backgroundColor: surface, padding: 7, borderRadius: radius.card }]}>
        <Button onPress={openPlayer} style={[row, { flex: 1, gap: 10 }]}><Art url={music.pic} /><View style={{ flex: 1, gap: 4 }}><Label bold>{music.name}</Label><Label size={12} muted>{!playing && status ? status : music.singer}</Label></View></Button>
        <Action icon={playing ? 'pause' : 'play'} title={playing ? '暂停' : '播放'} press={togglePlay} /><QueueButton compact />
      </View>}
      <View style={row}>{tabs.map(([icon, name], i) => <Button key={name} accessibilityRole="tab" accessibilityState={{ selected: i === tab }} android_ripple={{ color: theme['c-primary-alpha-800'], borderless: false }} style={{ flex: 1, alignItems: 'center', gap: 5, paddingVertical: 11 }} onPress={() => go(i)}>
        <Glyph name={icon} filled={i === tab} size={21} color={theme[i === tab ? 'c-primary-font-active' : 'c-font-label']} /><Label muted active={i === tab} size={12} bold={i === tab}>{name}</Label>
      </Button>)}</View>
    </>}
  </>
}
