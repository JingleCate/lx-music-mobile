import { useEffect, useSyncExternalStore, type RefObject } from 'react'
import { findNodeHandle, NativeModules, type View } from 'react-native'

const tones = new Map<string, string>()
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

// Use the first valid sample for both surfaces, even if two native reads race.
export function useCoverTone(url: string | null | undefined, ready: boolean, ref: RefObject<View | null>) {
  const tone = useSyncExternalStore(subscribe, () => url ? tones.get(url) : undefined)
  useEffect(() => {
    if (!url || tone || !ready || !NativeModules.ChengyinArtwork) return
    let live = true
    let timer: ReturnType<typeof setTimeout>
    const delays = [160, 280, 560]
    const sample = async(attempt: number) => {
      if (!live || tones.has(url)) return
      try {
        const tag = findNodeHandle(ref.current)
        const value: string | null = tag ? await NativeModules.ChengyinArtwork.sample(tag) : null
        if (!live || tones.has(url)) return
        if (value && /^#[a-f0-9]{6}$/i.test(value)) {
          if (tones.size >= 96) tones.delete(tones.keys().next().value!)
          tones.set(url, value)
          listeners.forEach(fn => fn())
          return
        }
      } catch { /* The image may still be attaching to the native view. */ }
      if (live && attempt + 1 < delays.length) schedule(attempt + 1)
    }
    function schedule(attempt: number) {
      timer = setTimeout(() => { void sample(attempt) }, delays[attempt])
    }
    schedule(0)
    return () => { live = false; clearTimeout(timer) }
  }, [url, tone, ready, ref])
  return tone
}
