import { useMemo,useState } from 'react'
import { View } from 'react-native'
import { useProgress, usePlayerMusicInfo, useStatusText } from '@/store/player/hook'
import { lyricIndex } from './logic'
import { seekTo } from './playback'
import { useNotice } from './notice'
import { Label,row } from './Controls'
import SeekBar from './SeekBar'

export default function Timeline({page,playing}:{page:number,playing:boolean}) {
  const song=usePlayerMusicInfo()
  const status=useStatusText()
  const toast=useNotice()
  const p=useProgress()
  const [seek,preview]=useState<number|null>(null)
  const between={...row,justifyContent:'space-between' as const}
  const lines = useMemo(() => (song.lrc || '').split(/\r?\n/).flatMap(line => {
    const text = line.replace(/\[[^\]]+\]/g, '').trim()
    return text ? Array.from(line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g), m => ({ time: Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000), text })) : []
  }).sort((a, b) => a.time - b.time), [song.lrc])
  const index = lyricIndex(lines, (seek ?? p.nowPlayTime) * 1000)
  return <>
      {!page && <View style={{ minHeight: 32, justifyContent: 'center' }}>
        <Label muted size={14}>{seek === null && !playing && status ? status : lines[index]?.text}</Label>
      </View>}
      <SeekBar key={song.id} duration={p.maxPlayTime} position={seek ?? p.nowPlayTime} dragging={seek !== null}
        preview={preview} commit={value => {
          void seekTo(value).catch(() => toast('无法跳转'))
          preview(null)
        }} />
      <View style={between}><Label muted active={seek !== null} numeric size={12}>{seek === null ? p.nowPlayTimeStr : Math.floor(seek / 60) + ':' + String(Math.floor(seek % 60)).padStart(2, '0')}</Label><Label muted numeric size={12}>{p.maxPlayTimeStr}</Label></View>
  </>
}
