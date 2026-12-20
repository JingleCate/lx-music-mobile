import { Pulse } from './Motion'
import { Button } from './gluestack'
import { textSize, lineHeight, secondary, radius, control } from './design'
import React, { useRef } from 'react'
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native'
import Glyph, { IconTile } from './Glyph'
import { useTheme } from '@/store/theme/hook'
import Image from '@/components/common/Image'
import Timer, { type TimeoutExitEditModalType, useTimeInfo } from '@/components/TimeoutExitEditModal'

export const row = { flexDirection: 'row', alignItems: 'center' } as const
export function Label({ children, size = textSize.body, lines = 1, white, inverse, muted, bold, active, numeric, medium }: React.PropsWithChildren<{ lines?: number, white?: boolean, inverse?:boolean, size?: number, muted?: boolean, bold?: boolean, active?: boolean, numeric?:boolean, medium?:boolean }>) {
  const t = useTheme()
  return <Text numberOfLines={lines} style={{ includeFontPadding:false, textAlignVertical:"center", fontSize: size, lineHeight:lineHeight(size), letterSpacing:size>=24?-0.45:0, fontVariant:numeric?['tabular-nums']:undefined, fontWeight: bold ? (size>=24?'700':'600') : medium?'500':'400', color: inverse ? t['c-content-background'] : white ? '#fff' : active ? t['c-primary-font-active'] : muted ? secondary(t.isDark) : t['c-font'] }}>{children}</Text>
}
export function Action({ icon, title, press, size = control.glyph, active }: { icon: string, title: string, press: () => void, size?: number, active?: boolean }) {
  const t = useTheme()
  return <Button accessibilityRole="button" accessibilityLabel={title} onPress={press} style={({ pressed }) => ({ width: control.hit, height: control.hit, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: pressed ? t['c-primary-alpha-800'] : 'transparent', opacity: pressed ? 0.72 : 1 })}>
    {({pressed})=><Pulse pressed={pressed} depth={0.96}><Glyph name={icon === 'repeat' && active ? 'repeat-one' : icon} filled={active} size={size} color={t[active ? 'c-primary-font-active' : 'c-font']} /></Pulse>}
  </Button>
}
export const ArtworkRevision = React.createContext(0)
export function Art({ url, size = 48, fluid, wide = false, onReady, anchor }: { anchor?: React.Ref<View>, url?: string | null, size?: number, fluid?: boolean, wide?: boolean, onReady?: () => void }) {
  const t = useTheme()
  const revision=React.useContext(ArtworkRevision)
  const previous=useRef(revision)
  const reload=revision!==previous.current && revision>0
  React.useEffect(()=>{previous.current=revision},[revision])
  return <View ref={anchor} collapsable={anchor?false:undefined} style={{ width: wide || fluid ? '100%' : size, aspectRatio: fluid ? 1 : undefined, height: fluid ? undefined : size, overflow: 'hidden', borderRadius: wide ? 0 : fluid ? radius.small : size > 80 ? radius.card : radius.thumb, backgroundColor: t['c-primary-alpha-800'] }}>
    {!url && <View style={{flex:1,alignItems:'center',justifyContent:'center'}}>
      <View style={{position:'absolute',width:'72%',aspectRatio:1,borderRadius:500,backgroundColor:t['c-primary'],opacity:0.09}}/>
      <View style={{position:'absolute',width:'54%',aspectRatio:1,borderRadius:500,backgroundColor:t['c-primary'],opacity:0.11}}/>
      <Glyph name="music" size={fluid||wide?32:Math.min(26,size*0.42)} color={t['c-primary-font-active']}/>
    </View>}
    {url ? <Image key={revision} cache={!reload} onArtworkReady={onReady} url={url} style={StyleSheet.absoluteFillObject} /> : null}
  </View>
}
export function Sleep({ compact = false }: { compact?: boolean }) {
  const ref = useRef<TimeoutExitEditModalType>(null)
  const time = useTimeInfo()
  const theme = useTheme()
  return <>
    <Button accessibilityRole="button" accessibilityLabel={time.active ? "定时停止，已开启" : "定时停止"} style={[row, { gap: 9, minHeight: 44, minWidth: 44, justifyContent: 'center' }]} onPress={() => ref.current?.show()}>
      <Glyph name="clock" size={21} color={theme['c-font']} />
      {compact && time.active && <View style={{position:'absolute',bottom:4,width:4,height:4,borderRadius:2,backgroundColor:theme['c-font']}}/>}
      {!compact && <Label size={15} active={time.active}>{time.active ? '定时中' : '定时停止'}</Label>}
    </Button>
    <Timer ref={ref} timeInfo={time} />
  </>
}

export function ListStatus({ icon, message, action, onPress, busy }: {
  icon: string, message: string, action?: string, onPress?: () => void, busy?: boolean
}) {
  const t = useTheme()
  return <View style={{ alignItems: 'center', paddingVertical: 22, gap: 10 }} accessibilityLiveRegion="polite">
    {busy ? <ActivityIndicator color={t['c-primary']} /> : <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: t['c-primary-alpha-800'], alignItems: 'center', justifyContent: 'center' }}>
      <Glyph name={icon} size={23} color={t['c-primary-font-active']} />
    </View>}
    <Text style={{ fontSize: 14, textAlign: 'center', color: secondary(t.isDark) }}>{message}</Text>
    {action && onPress && <Button accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({
      minHeight: 44, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 22,
      backgroundColor: t['c-primary-alpha-800'], opacity: pressed ? 0.6 : 1,
    })}><Label active bold size={14}>{action}</Label></Button>}
  </View>
}

export function SettingTitle({icon, title}:{icon:string,title:string}) {
  return <View style={[row,{gap:12,flexShrink:1}]}>
    <IconTile icon={icon}/>
    <View style={{flexShrink:1}}><Label medium lines={2}>{title}</Label></View>
  </View>
}
