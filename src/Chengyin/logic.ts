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


export const palette = [
  ['蓝色', '#0078e8', '#54aaff'],
  ['紫色', '#7435d9', '#b497ff'],
  ['青色', '#007e78', '#46cfbf'],
  ['亮绿', '#31c27c', '#45d990'],
  ['澄音橙', '#ff8200', '#ffa340'],
  ['玫红', '#c42956', '#ff87a2'],
] as const

// Keep stored palette indices stable when changing the initial theme.
export const defaultAccent = 4
export function accentColor(index: number | undefined, dark: boolean) {
  return (palette[index ?? defaultAccent] ?? palette[defaultAccent])[dark ? 2 : 1]
}

export function sleepLabel(seconds: number) {
  const left = Math.max(0, Math.ceil(seconds))
  return [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]
    .slice(left >= 3600 ? 0 : 1).map(n => String(n).padStart(2, '0')).join(':')
}

export function lyricIndex(lines: readonly { time: number }[], ms: number) {
  let low = 0
  let high = lines.length
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (lines[mid].time <= ms) low = mid + 1
    else high = mid
  }
  return low - 1
}

export function progressAt(x: number, width: number, duration: number) {
  return width > 0 ? Math.max(0, Math.min(1, x / width)) * duration : 0
}

export function queueRowHeight(fontScale:number) {
  return Math.max(62, Math.ceil(45 * fontScale) + 16)
}

// A neighbour moves one slot as the dragged centre crosses its own slot.
// Both rows use the same pixel displacement, including during snap-back.
export function queueShift(delta:number, height:number) {
  const start=(delta>0?delta-1:delta)*height
  return {
    inputRange:[start,start+height],
    outputRange:delta>0?[0,-height]:[height,0],
    extrapolate:'clamp' as const,
  }
}

// Mount the first viewport near the track before the sheet is revealed.
export function queueStart(index:number, panelHeight:number, rowHeight:number) {
  const preceding=Math.max(0,Math.floor((panelHeight-116)/rowHeight/3))
  return Math.max(0,index-preceding)
}

export function queueLayout(index: number, later: number, rowHeight=56) {
  const header = later ? 46 : 0
  const section = later && index >= later ? 44 : 0
  const offset = header + index*rowHeight
  return {index, offset:offset+(index>later?section:0), length:rowHeight+(index===later?section:0)}
}

export function bookmarkMatches(a: {source:string,id:string,chart?:boolean}, b: {source:string,id:string,chart?:boolean}) {
  return a.id===b.id && a.source===b.source && !!a.chart===!!b.chart
}

export function reorder<T>(items:readonly T[], from:number, to:number) {
  const result=items.slice()
  if (from>=0 && from<items.length && to>=0 && to<items.length && from!==to) {
    result.splice(to,0,...result.splice(from,1))
  }
  return result
}

// Split multi-character timing tags without taking time from gaps between them.
export function characterTimes(raw:string,start:number,text:string,next?:number) {
  const timed=raw ? timedWords(raw,start,text) : []
  const end=next && next>start ? next : start+Math.max(1600,Math.min(6000,Array.from(text).length*280))
  const spans=timed.length ? timed : [{at:start,end,text}]
  const units:Word[]=[]
  for(const span of spans){
    const chars=Array.from(span.text)
    const duration=(span.end-span.at)/chars.length
    chars.forEach((char,i)=>units.push({text:char,at:span.at+i*duration,end:span.at+(i+1)*duration}))
  }
  return units
}

// Adjust brightness without rotating the selected hue. Lyrics sit on a moving wash.
export function lyricInk(color:string,dark:boolean,background?:string) {
  if(!/^#[a-f0-9]{6}$/i.test(color))return dark?'#ffffff':'#18181b'
  const channels=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
  const rgb=channels(color)
  const cover=background && /^#[a-f0-9]{6}$/i.test(background)?channels(background):rgb
  const lightness=([r,g,b]:number[])=>0.2126*r+0.7152*g+0.0722*b
  // Reserve contrast for the darkest/lightest part of the moving gradient.
  const shade=lightness(cover)/255
  const target=dark?0.47+0.15*shade:0.117-0.035*(1-shade)
  for(let step=0;step<=20;step++){
    const values=rgb.map(c=>Math.round(c+((dark?255:0)-c)*step/20))
    const [r,g,b]=values.map(c=>c<=10?c/3294.6:Math.pow((c/255+0.055)/1.055,2.4))
    const light=lightness([r,g,b])
    if(dark?light>=target:light<=target)return '#'+values.map(v=>v.toString(16).padStart(2,'0')).join('')
  }
  return color
}

const qualityNames: Record<LX.Quality,string> = {
  '128k':'128K','192k':'192K','320k':'320K',
  flac:'FLAC',flac24bit:'FLAC 24bit',ape:'APE 无损',wav:'WAV',
}

export function qualityTags(song:LX.Music.MusicInfo,supported?:LX.Quality[]) {
  if(song.source==='local')return [song.meta.ext?.toUpperCase() || '本地文件']
  const declared=new Set<string>([
    ...(song.meta.qualitys ?? []).map(item=>item.type),
    ...Object.keys(song.meta._qualitys ?? {}).filter(k=>song.meta._qualitys?.[k as LX.Quality]),
  ])
  return (Object.keys(qualityNames) as LX.Quality[])
    .filter(k=>declared.has(k) && (!supported || supported.includes(k)))
    .map(k=>qualityNames[k])
}
