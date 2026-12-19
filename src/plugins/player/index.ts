import { trace } from '@/Chengyin/trace'
import TrackPlayer from 'react-native-track-player'
import { updateOptions, setVolume, setPlaybackRate, migratePlayerCache } from './utils'

// const listenEvent = () => {
//   TrackPlayer.addEventListener('playback-error', err => {
//     console.log('playback-error', err)
//   })
//   TrackPlayer.addEventListener('playback-state', info => {
//     console.log('playback-state', info)
//   })
//   TrackPlayer.addEventListener('playback-track-changed', info => {
//     console.log('playback-track-changed', info)
//   })
//   TrackPlayer.addEventListener('playback-queue-ended', info => {
//     console.log('playback-queue-ended', info)
//   })
// }

let pending: Promise<void> | undefined
// Track native setup separately so configuration can be retried without a second setup.
let needsConfiguration = false

const initial = async({ volume, playRate, cacheSize, isHandleAudioFocus, isEnableAudioOffload }: {
  volume: number
  playRate: number
  cacheSize: number
  isHandleAudioFocus: boolean
  isEnableAudioOffload: boolean
}) => {
  if (pending) return pending
  const state = global.lx.playerStatus
  if (state.isInitialized) return
  state.isIniting = true
  const started = Date.now()
  pending = Promise.resolve().then(async() => {
    if (!needsConfiguration) {
      await migratePlayerCache()
      await TrackPlayer.setupPlayer({
        // TrackPlayer takes KiB. Keep disabled/smaller caches and cap legacy settings.
        maxCacheSize: (Number.isFinite(cacheSize) ? Math.max(0, Math.min(cacheSize, 512)) : 512) * 1024,
        maxBuffer: 1000,
        waitForBuffer: true,
        handleAudioFocus: isHandleAudioFocus,
        audioOffload: isEnableAudioOffload,
        autoUpdateMetadata: false,
      })
      needsConfiguration = true
    }
    await updateOptions()
    await setVolume(volume)
    await setPlaybackRate(playRate)
    needsConfiguration = false
    state.isInitialized = true
    trace('播放器就绪 · ' + (Date.now() - started) + ' 毫秒')
  }).catch(error => {
    trace(needsConfiguration ? '播放器配置' : '播放器初始化', error)
    throw error
  }).finally(() => {
    state.isIniting = false
    pending = undefined
  })
  return pending
}

const isInitialized = () => global.lx.playerStatus.isInitialized


export {
  initial,
  isInitialized,
  setVolume,
  setPlaybackRate,
}

export {
  setResource,
  setPause,
  setPlay,
  setCurrentTime,
  getDuration,
  setStop,
  resetPlay,
  getPosition,
  updateMetaData,
  onStateChange,
  isEmpty,
  useBufferProgress,
  initTrackInfo,
} from './utils'
