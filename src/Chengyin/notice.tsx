import React, { useCallback } from 'react'
import { Text, View, PixelRatio } from 'react-native'
import { getToastHook } from './gluestack/toast/Toast'
import { useTheme } from '@/store/theme/hook'
import { radius, space } from './design'

export { ToastProvider } from './gluestack/toast/Toast'
const useToast = getToastHook(View)
export function useNotice() {
  const { show } = useToast()
  const t = useTheme()
  return useCallback((message: string, id?:string) => {
    show({ id, placement: 'bottom', duration: id==='play-mode'?1300:2200, render: () =>
      <View style={{ minWidth: Math.ceil(14 * 5 * PixelRatio.getFontScale()) + space.lg * 2, maxWidth:'100%', backgroundColor: t['c-font'], borderRadius: radius.card, paddingVertical: space.md, paddingHorizontal: space.lg }}>
        <Text accessibilityLiveRegion="polite" style={{ color: t['c-content-background'], fontSize: 14, textAlign:'center', lineHeight:22, flexShrink:1 }}>{message}</Text>
      </View>,
    })
  }, [show, t])
}
