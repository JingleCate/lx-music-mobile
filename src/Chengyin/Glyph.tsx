import Ionicons from 'react-native-vector-icons/Ionicons'

const names: Record<string, string> = {
  home: 'home-outline', 'book-open': 'library-outline', sliders: 'options-outline',
  search: 'search-outline', clock: 'time-outline', music: 'musical-notes-outline',
  activity: 'pulse-outline', x: 'close', 'chevron-left': 'chevron-back',
  'chevron-right': 'chevron-forward', 'refresh-cw': 'refresh', heart: 'heart-outline',
  'skip-back': 'play-skip-back', 'skip-forward': 'play-skip-forward',
  'folder-plus': 'folder-open-outline', 'trash-2': 'trash-outline', check: 'checkmark',
  'volume-2': 'volume-high-outline', plus: 'add', more: 'ellipsis-horizontal',
  later: 'time-outline', playlist: 'add-circle-outline', link: 'link-outline',
}

export default function Glyph({ name, size, color, filled = false }: {
  name: string, size: number, color: string, filled?: boolean
}) {
  const icon = names[name] ?? name
  return <Ionicons name={filled ? icon.replace(/-outline$/, '') : icon} size={size} color={color}
    allowFontScaling={false} style={{ includeFontPadding: false, textAlign: 'center', transform: [{ translateX: name === 'play' ? size * 0.06 : 0 }] }} />
}
