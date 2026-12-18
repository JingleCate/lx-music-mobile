import { syncLyricPosition } from '@/plugins/lyric'
import player from '@/store/player/state'
import { setCurrentTime } from '@/plugins/player/utils'
import { playback } from './session'
import { setNowPlayTime } from './progress'

let revision = 0
let sample = 0
let applied = 0
let pending: { target: number, previous: number, until: number } | undefined

export function resetSeek() {
  revision++
  pending = undefined
}

// A resume callback may arrive before native playback acknowledges the seek.
export function lyricPositionReader() {
  const token = revision
  return (position: number) => {
    if (token !== revision) return player.progress.nowPlayTime
    if (pending && (pending.until === Infinity || (Date.now() < pending.until && Math.abs(position - pending.target) > 1.5))) return pending.target
    return position
  }
}

export function positionReader() {
  const order = ++sample
  const token = revision
  const song = player.musicInfo.id
  return (position: number) => {
    if (order <= applied || token !== revision || song !== player.musicInfo.id || !Number.isFinite(position) || position < 0) return false
    if (pending) {
      // Native seek completion can precede the first updated position sample.
      if (pending.until === Infinity || (Date.now() < pending.until && Math.abs(position - pending.target) > 1.5)) return false
      resetSeek()
    }
    if (!position && player.progress.nowPlayTime > 0) return false
    applied = order
    setNowPlayTime(position)
    return true
  }
}

export async function seekTo(target: number) {
  const song = player.musicInfo.id
  if (!song || !Number.isFinite(target) || target < 0) return
  const token = ++revision
  const previous = pending?.until === Infinity ? pending.previous : player.progress.nowPlayTime
  const task = pending = { target, previous, until: Infinity }
  setNowPlayTime(target)
  syncLyricPosition(target, player.isPlay)
  try {
    await playback.seek(() => setCurrentTime(target))
    if (revision === token) {
      revision++
      task.until = Date.now() + 1600
    }
  } catch (error) {
    if (revision !== token || song !== player.musicInfo.id) return
    resetSeek()
    setNowPlayTime(previous)
    syncLyricPosition(previous, player.isPlay)
    throw error
  }
}
