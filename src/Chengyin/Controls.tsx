import React, { useRef } from 'react'
import { View, Pressable, Text, StyleSheet } from 'react-native'
import Feather from 'react-native-vector-icons/Feather'
import { useTheme } from '@/store/theme/hook'
import Image from '@/components/common/Image'
import Timer, { type TimeoutExitEditModalType, useTimeInfo } from '@/components/TimeoutExitEditModal'

export const row = { flexDirection: 'row', alignItems: 'center' } as const
export function Label({ children, size = 15, white, muted, bold, active }: React.PropsWithChildren<{ white?: boolean, size?: number, muted?: boolean, bold?: boolean, active?: boolean }>) {
  const t = useTheme()
  return <Text numberOfLines={1} style={{ fontSize: size, fontWeight: bold ? '600' : '400', color: white ? '#fff' : t[active ? 'c-primary-font-active' : muted ? 'c-font-label' : 'c-font'] }}>{children}</Text>
}
export function Action({ icon, title, press, size = 21, active }: { icon: string, title: string, press: () => void, size?: number, active?: boolean }) {
  const t = useTheme()
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={press} style={{ padding: 11 }}>
    <Feather name={icon} size={size} color={t[active ? 'c-primary-font-active' : 'c-font']} />
  </Pressable>
}
export function Art({ url, size = 48, wide = false, onReady }: { url?: string | null, size?: number, wide?: boolean, onReady?: () => void }) {
  const t = useTheme()
  return <View style={{ width: wide ? '100%' : size, height: wide ? 218 : size, overflow: 'hidden', borderRadius: size > 80 || wide ? 22 : 11, backgroundColor: t['c-primary-alpha-800'] }}>
    <View style={{ position: 'absolute', width: '38%', aspectRatio: 1, borderRadius: 500, top: '15%', left: '43%', backgroundColor: t['c-primary'] }} />
    {['c-primary-alpha-500','c-content-background'].map((key, i) => <View key={key} style={{ position: 'absolute', width: '160%', height: '122%', borderRadius: 500, left: '-15%', top: i ? '59%' : '46%', transform: [{ rotate: '-12deg' }], backgroundColor: i ? t['c-content-background'] : t['c-primary-alpha-500'] }} />)}
    {url ? <Image onArtworkReady={onReady} url={url} style={StyleSheet.absoluteFillObject} /> : null}
  </View>
}
export function Sleep() {
  const ref = useRef<TimeoutExitEditModalType>(null)
  const time = useTimeInfo()
  const theme = useTheme()
  return <>
    <Pressable style={[row, { gap: 7, padding: 12 }]} onPress={() => ref.current?.show()}>
      <Feather name="clock" size={17} color={theme['c-font-label']} />
      <Label muted active={time.active}>{time.active ? '定时中' : '定时停止'}</Label>
    </Pressable>
    <Timer ref={ref} timeInfo={time} />
  </>
}
