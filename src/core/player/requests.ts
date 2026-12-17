export class PlaybackRequests {
  private generation = 0
  private cleanup?: () => void
  checkpoint() {
    const token = this.generation
    return () => this.generation === token
  }
  invalidate() {
    this.generation++
    const cancel = this.cleanup
    this.cleanup = undefined
    cancel?.()
  }
  begin(cleanup: () => void) {
    this.invalidate()
    this.cleanup = cleanup
    const id = this.generation
    return {
      id,
      current: () => id === this.generation,
      finish: () => {
        if (id !== this.generation) return
        this.invalidate()
      },
    }
  }
}
export const requests = new PlaybackRequests()
