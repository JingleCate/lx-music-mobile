import { Button } from './gluestack'
import { textSize } from './design'
import React, { useRef } from 'react'
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native'
import Glyph from './Glyph'
import { useTheme } from '@/store/theme/hook'
import Image from '@/components/common/Image'
import Timer, { type TimeoutExitEditModalType, useTimeInfo } from '@/components/TimeoutExitEditModal'

export const row = { flexDirection: 'row', alignItems: 'center' } as const
export function Label({ children, size = textSize.body, lines = 1, white, muted, bold, active }: React.PropsWithChildren<{ lines?: number, white?: boolean, size?: number, muted?: boolean, bold?: boolean, active?: boolean }>) {
  const t = useTheme()
  return <Text numberOfLines={lines} style={{ fontSize: size, fontWeight: bold ? '600' : '400', color: white ? '#fff' : t[active ? 'c-primary-font-active' : muted ? 'c-font-label' : 'c-font'] }}>{children}</Text>
}
export function Action({ icon, title, press, size = 21, active }: { icon: string, title: string, press: () => void, size?: number, active?: boolean }) {
  const t = useTheme()
  return <Button accessibilityRole="button" accessibilityLabel={title} onPress={press} style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: pressed ? t['c-primary-alpha-800'] : 'transparent', opacity: pressed ? 0.72 : 1 })}>
    <Glyph name={icon} filled={active} size={size} color={t[active ? 'c-primary-font-active' : 'c-font']} />
    {icon === 'repeat' && active && <Text style={{ position: 'absolute', fontSize: 9, color: t['c-primary-font-active'], fontWeight: '700' }}>1</Text>}
  </Button>
}
export function Art({ url, size = 48, fluid, wide = false, onReady }: { url?: string | null, size?: number, fluid?: boolean, wide?: boolean, onReady?: () => void }) {
  const t = useTheme()
  return <View style={{ width: wide || fluid ? '100%' : size, aspectRatio: fluid ? 1 : undefined, height: fluid ? undefined : wide ? 218 : size, overflow: 'hidden', borderRadius: size > 80 || wide ? 22 : 11, backgroundColor: t['c-primary-alpha-800'] }}>
    <View style={{ position: 'absolute', width: '38%', aspectRatio: 1, borderRadius: 500, top: '15%', left: '43%', backgroundColor: t['c-primary'] }} />
    {['c-primary-alpha-500','c-content-background'].map((key, i) => <View key={key} style={{ position: 'absolute', width: '160%', height: '122%', borderRadius: 500, left: '-15%', top: i ? '59%' : '46%', transform: [{ rotate: '-12deg' }], backgroundColor: i ? t['c-content-background'] : t['c-primary-alpha-500'] }} />)}
    {url ? <Image onArtworkReady={onReady} url={url} style={StyleSheet.absoluteFillObject} /> : null}
  </View>
}
export function Sleep({ compact = false }: { compact?: boolean }) {
  const ref = useRef<TimeoutExitEditModalType>(null)
  const time = useTimeInfo()
  const theme = useTheme()
  return <>
    <Button accessibilityRole="button" accessibilityLabel={time.active ? "定时停止，已开启" : "定时停止"} style={[row, { gap: 9, minHeight: 44, minWidth: 44, justifyContent: 'center' }]} onPress={() => ref.current?.show()}>
      <Glyph name="clock" size={21} color={theme[time.active ? 'c-primary-font-active' : 'c-font-label']} />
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
    <Text style={{ fontSize: 14, textAlign: 'center', color: t['c-font-label'] }}>{message}</Text>
    {action && onPress && <Button accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({
      minHeight: 44, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 22,
      backgroundColor: t['c-primary-alpha-800'], opacity: pressed ? 0.6 : 1,
    })}><Label active bold size={14}>{action}</Label></Button>}
  </View>
}

export function SettingTitle({icon, title}:{icon:string,title:string}) {
  const t=useTheme()
  return <View style={[row,{gap:10,flexShrink:1}]}>
    <Glyph name={icon} color={t['c-primary-font-active']} size={20}/>
    <Label>{title}</Label>
  </View>
}
