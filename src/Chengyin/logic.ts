import type { Model } from './library'

export function rank(ids: string[], data: Model) {
  const known = new Set(ids)
  const ordered = [...new Set([...data.pinned, ...data.order, ...ids])].filter(id => known.has(id))
  const counts = new Map<string, number>()
  for (const item of data.recent) counts.set(item.list, (counts.get(item.list) ?? 0) + 1)
  const frequent = ids.filter(id => counts.has(id)).sort((a, b) => counts.get(b)! - counts.get(a)!).slice(0, 4)
  const seen = new Set<string>()
  const recent = data.recent.filter(item => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  }).slice(0, 12)
  return { ordered, frequent, recent }
}

export type Word = { at: number, end: number, text: string }
let lastRaw = ''
let byTime = new Map<number, Word[]>()

export function timedWords(raw: string, time: number, text: string) {
  if (lastRaw !== raw) {
    lastRaw = raw
    byTime = new Map()
    for (const line of raw.split(/\r?\n/)) {
      const head = /^\[(\d+):(\d+)\.(\d{1,3})\]/.exec(line)
      if (!head) continue
      const start = (Number(head[1]) * 60 + Number(head[2])) * 1000 + Number(head[3].padEnd(3, '0'))
      const words: Word[] = []
      const re = /<(\d+),(\d+)>([^<]+)/g
      let hit: RegExpExecArray | null
      while ((hit = re.exec(line)) !== null) {
        const at = start + Number(hit[1])
        words.push({ at, end: at + Number(hit[2]), text: hit[3] })
      }
      if (words.length) byTime.set(start, words)
    }
  }
  const words = byTime.get(Math.round(time))
  return words && words.map(w => w.text).join('').trim() === text.trim() ? words : []
}

