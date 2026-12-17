export const labels = {
  idle: '空闲', preparing: '准备中', resolving: '获取播放地址', retrying: '等待重试',
  loading: '加载音频', buffering: '缓冲中', playing: '播放中', paused: '已暂停',
  seeking: '跳转中', ended: '已结束', error: '播放失败',
} as const
type Phase = keyof typeof labels

export class PlaybackSession {
  private phase: Phase = 'idle'
  private revision = 0
  private beforeSeek: Phase = 'idle'
  isPlaying = () => this.phase === 'playing' || (this.phase === 'seeking' && this.beforeSeek === 'playing')
  syncTransport(playing: boolean) {
    if (playing) this.transition('playing')
    else if (this.isPlaying()) this.transition('paused')
  }
  private readonly listeners = new Set<() => void>()
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  read = () => this.phase
  transition(next: Phase) {
    this.revision++
    if (this.phase === next) return
    this.phase = next
    this.listeners.forEach(listener => listener())
  }
  async seek(run: () => Promise<unknown>) {
    if (this.phase !== 'seeking') this.beforeSeek = this.phase
    this.transition('seeking')
    const token = this.revision
    try {
      await run()
    } finally {
      if (this.revision === token) this.transition(this.beforeSeek)
    }
  }
}
export const playback = new PlaybackSession()
