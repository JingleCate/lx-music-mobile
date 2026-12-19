import { memo } from 'react'
import { Pressable, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { Art, Label, row } from './Controls'
import Glyph from './Glyph'
import SongMenu from './SongMenu'
import type { Entry } from './library'
import { space } from './design'

interface Props {
  item: LX.Music.MusicInfo | Entry
  active?: boolean
  playing?: boolean
  queue?: boolean
  compact?: boolean
  onPlay?: () => void
}

export default function SongRow({ item, active, playing, queue, compact, onPlay }: Props) {
  const song = 'list' in item ? item.song : item
  return <View style={[row,{ minHeight: 64, flex: 1 }]}>
    <Pressable disabled={!onPlay} accessibilityRole={onPlay ? 'button' : undefined} accessibilityState={{selected:active}}
      onPress={onPlay} style={({pressed}) => [row,{ minHeight: 64, flex: 1, gap: queue ? space.sm : 12, opacity: pressed ? 0.55 : 1 }]}>
      <SongContent item={item} active={active} queue={queue} compact={compact} playing={!!active && playing} />
    </Pressable>
    <SongMenu song={song} origin={'list' in item ? item : undefined} />
  </View>
}

const SongContent = memo(function SongContent({ item, active, playing, queue, compact }: Omit<Props, 'onPlay'>) {
  const theme = useTheme()
  const song = 'list' in item ? item.song : item
  const options = song?.source === 'local' ? [] : song?.meta.qualitys ?? []
  const quality = song?.source === 'local' ? '本地' : options.some(q => q.type.startsWith('flac'))
    ? '可选无损' : options.length ? '可选 ' + options[0].type : ''
  return <>
      <Art size={compact?36:44} url={song?.meta.picUrl} />
      <View style={{flex:1,gap:compact?0:4}}>
        <Label medium active={active} bold={active}>{item.name}</Label>
        <Label muted size={13}>{[item.singer, compact ? null : queue ? quality : song?.meta.albumName].filter(Boolean).join(' · ')}</Label>
        {compact && <Label numeric muted size={12}>{[song?.interval,quality].filter(Boolean).join(" · ")}</Label>}
      </View>
      {!compact && <View style={{minWidth:36,alignItems:"flex-end"}}>{active && playing ? <Glyph name="volume-2" size={17} color={theme['c-primary']} /> : <Label numeric muted size={12}>{song?.interval}</Label>}</View>}
  </>
})
