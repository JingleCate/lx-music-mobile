export const space = { xs: 4, sm: 8, md: 12, lg: 16, page: 20, xl: 24 } as const
export const radius = { small: 12, card: 20, modal: 26 } as const
export const textSize = { caption: 12, body: 15, section: 19, title: 28 } as const
export const surfaceColor = (dark: boolean) => dark ? '#18181b' : '#fff'

export const lineHeight = (size:number) => Math.ceil(size * (size >= 19 ? 1.27 : 1.38))
export const panel = (dark:boolean) => ({
  borderRadius:radius.card, backgroundColor:surfaceColor(dark),
  borderWidth:0.75, borderColor:dark?'#ffffff0f':'#10182808',
})
export const canvas = (dark:boolean) => dark ? '#09090b' : '#f6f6f7'

export const neutral = (dark:boolean) => dark ? '#29292e' : '#f2f3f5'

export const glass = (dark:boolean) => ({
  backgroundColor: dark ? 'rgba(26,26,31,0.96)' : 'rgba(255,255,255,0.96)',
  borderColor: dark ? '#ffffff24' : '#ffffffcd', borderWidth:0.8,
  shadowColor:dark?'#000':'#283247',
})
export const dockOverlap = 24
