import React, { useCallback } from 'react'
import { Text, View } from 'react-native'
import { getToastHook } from './gluestack/toast/Toast'
import { useTheme } from '@/store/theme/hook'
import { radius, space } from './design'

export { ToastProvider } from './gluestack/toast/Toast'
const useToast = getToastHook(View)
export function useNotice() {
  const { show } = useToast()
  const t = useTheme()
  return useCallback((message: string) => {
    show({ placement: 'bottom', duration: 2200, render: () =>
      <View style={{ backgroundColor: t['c-font'], borderRadius: radius.card, paddingVertical: space.md, paddingHorizontal: space.lg }}>
        <Text accessibilityLiveRegion="polite" style={{ color: t['c-content-background'], fontSize: 14 }}>{message}</Text>
      </View>,
    })
  }, [show, t])
}
