export const space = { xs: 4, sm: 8, md: 12, lg: 16, page: 20, xl: 24, section: 32 } as const
export const radius = { thumb: 8, small: 12, card: 16, modal: 24 } as const
export const textSize = { caption: 12, meta: 13, body: 15, song: 16, section: 19, hero: 26, title: 28 } as const
export const surfaceColor = (dark: boolean) => dark ? '#18181b' : '#fff'

// CJK headings need room for dense strokes. Keep metadata on a stable baseline.
export const lineHeight = (size:number) => {
  if (size===28) return 36
  if (size===19) return 26
  if (size===15) return 23
  return Math.ceil(size*(size>=19?1.3:1.5))
}
export const secondary = (dark:boolean) => dark ? '#b4b4bc' : '#65656e'
export const control = { hit:44, glyph:20, row:56, cover:42, ring:50, inset:16, top:4 } as const
export const panel = (dark:boolean) => ({
  borderRadius:radius.card, backgroundColor:surfaceColor(dark),
  borderWidth:0.75, borderColor:dark?'#ffffff17':'#1018280c',
})
export const canvas = (dark:boolean) => dark ? '#09090b' : '#f6f6f7'

export const neutral = (dark:boolean) => dark ? '#29292e' : '#f2f3f5'

export const glass = (dark:boolean) => ({
  // All transmitted light comes from the blurred snapshot. A translucent
  // base would also let a second, perfectly sharp copy of the page through.
  backgroundColor: dark ? '#191a1f' : '#f8f9fb',
  borderColor: dark ? '#ffffff24' : '#ffffffb8', borderWidth:0.8,
  shadowColor:dark?'#000':'#283247',
})
export const dockOverlap = 8

export const settingCard=(dark:boolean)=>({
  ...panel(dark),paddingHorizontal:space.lg,marginTop:space.md,marginBottom:space.xl,
})

export const iconTile = {
  size:32, radius:radius.thumb, glyph:18,
  backgroundOpacity:(dark:boolean)=>dark?0.19:0.125,
} as const
