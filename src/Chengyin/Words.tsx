import { useEffect, useMemo, useState } from 'react'
import { Text } from 'react-native'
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
    let running = player.isPlay
    const sync = () => {
      base = player.progress.nowPlayTime * 1000
      stamp = Date.now()
      running = player.isPlay
      update(base)
    }
    const clock = setInterval(() => {
      if (running) update(base + Math.min(1200, Date.now() - stamp) * player.playRate)
    }, 60)
    global.state_event.on('playProgressChanged', sync)
    global.state_event.on('playStateChanged', sync)
    return () => {
      clearInterval(clock)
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
