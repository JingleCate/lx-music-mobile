import { useEffect, useMemo, useState } from 'react'
import { AppState, Text, processColor } from 'react-native'
import { usePlayerMusicInfo } from '@/store/player/hook'
import player from '@/store/player/state'
import { useTheme } from '@/store/theme/hook'
import { useLibraryValue } from './library'

import { timedWords, type Word } from './logic'

function wordColor(ms: number, start: number, end: number, muted: string, accent: string) {
  const from = processColor(muted)
  const to = processColor(accent)
  if (typeof from !== 'number' || typeof to !== 'number') return accent
  const fraction = 0.65 + 0.35 * Math.min(1, (ms - start) / Math.max(1, (end - start) * 0.7))
  const channel = (shift: number) => Math.round(((from >>> shift) & 255) * (1 - fraction) + ((to >>> shift) & 255) * fraction)
  return 'rgba(' + [channel(16), channel(8), channel(0), channel(24) / 255].join(',') + ')'
}

const Highlight = ({ words, motion }: { words: Word[], motion: boolean }) => {
  const theme = useTheme()
  const [ms, update] = useState(player.progress.nowPlayTime * 1000)
  useEffect(() => {
    let base = player.progress.nowPlayTime * 1000
    let stamp = Date.now()
    let active = AppState.currentState === 'active'
    let clock: ReturnType<typeof setInterval> | undefined
    const stop = () => {
      if (clock !== undefined) clearInterval(clock)
      clock = undefined
    }
    const sync = () => {
      base = player.progress.nowPlayTime * 1000
      stamp = Date.now()
      if (!active || !player.isPlay) stop()
      if (!active) return
      update(base)
      if (clock === undefined && player.isPlay) {
        clock = setInterval(() => {
          const elapsed = Math.max(0, Math.min(1200, Date.now() - stamp))
          update(base + elapsed * player.playRate)
        }, 60)
      }
    }
    const listener = AppState.addEventListener('change', state => {
      active = state === 'active'
      sync()
    })
    sync()
    global.state_event.on('playProgressChanged', sync)
    global.state_event.on('playStateChanged', sync)
    return () => {
      stop()
      listener.remove()
      global.state_event.off('playProgressChanged', sync)
      global.state_event.off('playStateChanged', sync)
    }
  }, [])
  const accent = theme['c-font']
  const muted = theme['c-font-label']
  return <>{words.map((word, index) => (
    <Text key={index} style={{
      fontWeight: ms >= word.at ? '800' : '400',
      color: ms < word.at ? muted : !motion || ms >= word.end ? accent : wordColor(ms, word.at, word.end, muted, accent),
    }}>{word.text}</Text>
  ))}</>
}

export default function Words({ time, text }: { time: number, text: string }) {
  const { lxlrc } = usePlayerMusicInfo()
  const motion = useLibraryValue('motion')
  const words = useMemo(() => lxlrc ? timedWords(lxlrc, time, text) : [], [lxlrc, time, text])
  return words.length ? <Highlight words={words} motion={motion} /> : <>{text}</>
}
