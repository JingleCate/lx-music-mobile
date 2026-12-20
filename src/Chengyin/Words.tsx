import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { AppState, Text, processColor } from 'react-native'
import { usePlayerMusicInfo } from '@/store/player/hook'
import player from '@/store/player/state'
import { useTheme } from '@/store/theme/hook'
import { useLibraryValue } from './library'

import { lyricInk, characterTimes, type Word } from './logic'

export const LyricBackdrop=createContext<string|undefined>(undefined)

function wordColor(ms: number, start: number, end: number, muted: string, accent: string) {
  const from = processColor(muted)
  const to = processColor(accent)
  if (typeof from !== 'number' || typeof to !== 'number') return accent
  const fraction = 0.16 + 0.84 * Math.min(1, (ms - start) / Math.max(1, (end - start) * 0.85))
  const channel = (shift: number) => Math.round(((from >>> shift) & 255) * (1 - fraction) + ((to >>> shift) & 255) * fraction)
  return 'rgba(' + [channel(16), channel(8), channel(0), channel(24) / 255].join(',') + ')'
}

const Highlight = ({ words, motion }: { words: Word[], motion: boolean }) => {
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
        }, motion ? 32 : 80)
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
  }, [motion])
  return <WordPaint words={words} motion={motion} ms={ms}/>
}

export function WordPaint({words,motion,ms}:{words:Word[],motion:boolean,ms:number}) {
  const theme=useTheme()
  const primary=theme['c-primary']
  const backdrop=useContext(LyricBackdrop)
  const accent = useMemo(()=>lyricInk(primary,theme.isDark,backdrop),[primary,theme.isDark,backdrop])
  const ink = theme['c-font']
  const index=words.findIndex(w=>ms<w.end)
  const cursor=index<0?words.length:index
  const current=words[cursor]
  const active=current && ms>=current.at
  const {line,offsets}=useMemo(()=>{
    let line=''
    const offsets=[0]
    for(const word of words){line+=word.text;offsets.push(line.length)}
    return {line,offsets}
  },[words])
  return <>
    <Text style={{fontWeight:'700',color:accent}}>{line.slice(0,offsets[cursor])}</Text>
    {active && <Text style={{fontWeight:'700',color:motion?wordColor(ms,current.at,current.end,ink,accent):accent}}>{current.text}</Text>}
    <Text style={{fontWeight:'700',color:ink}}>{line.slice(offsets[cursor+(active?1:0)])}</Text>
  </>
}

export default function Words({ time, text, next }: { time:number,text:string,next?:number }) {
  const { lxlrc } = usePlayerMusicInfo()
  const motion = useLibraryValue('motion')
  const end = next ?? player.progress.maxPlayTime * 1000
  const words = useMemo(()=>characterTimes(lxlrc??'',time,text,end),[lxlrc,time,text,end])
  return <Highlight words={words} motion={motion}/>
}
