export class PlaybackRequests {
  private handoff = 0
  private generation = 0
  private cleanup?: () => void
  checkpoint() {
    const token = this.generation
    return () => this.generation === token
  }
  invalidate() {
    this.handoff++
    this.release()
  }
  private release() {
    this.generation++
    const cancel = this.cleanup
    this.cleanup = undefined
    cancel?.()
  }
  begin(cleanup: () => void) {
    this.invalidate()
    this.cleanup = cleanup
    const id = this.generation
    const token = this.handoff
    return {
      // Native loading can outlive URL resolution.
      canPlay: () => token === this.handoff,
      id,
      current: () => id === this.generation,
      finish: () => {
        if (id !== this.generation) return
        this.release()
      },
    }
  }
}
export const requests = new PlaybackRequests()
