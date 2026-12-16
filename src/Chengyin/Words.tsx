import { useEffect, useMemo, useState } from 'react'
import { AppState, Text } from 'react-native'
import { usePlayerMusicInfo } from '@/store/player/hook'
import player from '@/store/player/state'
import { useTheme } from '@/store/theme/hook'
import { useLibrary } from './library'

import { timedWords, type Word } from './logic'

const Highlight = ({ words }: { words: Word[] }) => {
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
  return <>{words.map((word, index) => (
    <Text key={index} style={{
      color: ms < word.at ? theme['c-font-label'] : theme['c-primary-font-active'],
      textDecorationLine: ms >= word.at && ms < word.end ? 'underline' : 'none',
    }}>{word.text}</Text>
  ))}</>
}

export default function Words({ time, text }: { time: number, text: string }) {
  const { lxlrc } = usePlayerMusicInfo()
  const { motion } = useLibrary()
  const words = useMemo(() => motion && lxlrc ? timedWords(lxlrc, time, text) : [], [motion, lxlrc, time, text])
  return words.length ? <Highlight words={words} /> : <>{text}</>
}
