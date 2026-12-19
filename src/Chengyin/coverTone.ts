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
    const timer = setTimeout(() => {
      const tag = findNodeHandle(ref.current)
      if (!tag || tones.has(url)) return
      void NativeModules.ChengyinArtwork.sample(tag).then((value: string | null) => {
        if (!live || !value || tones.has(url)) return
        if (tones.size >= 32) tones.delete(tones.keys().next().value!)
        tones.set(url, value)
        listeners.forEach(fn => fn())
      }).catch(() => {})
    }, 300)
    return () => { live = false; clearTimeout(timer) }
  }, [url, tone, ready, ref])
  return tone
}
