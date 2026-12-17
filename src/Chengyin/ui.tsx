import { Surface, Button, SwitchRoot } from './gluestack'
import type { PropsWithChildren } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { radius, space, surfaceColor } from './design'

// Provider-dependent components live here. Screens only know the app-level contract.
export function Dialog({ visible, dismiss, children, tall }: PropsWithChildren<{
  visible: boolean, dismiss: () => void, tall?: boolean
}>) {
  const theme = useTheme()
  return <Surface visible={visible} animationType="fade" onRequestClose={dismiss}>
    <View style={styles.overlay}>
      <Button accessibilityLabel="关闭弹窗" style={StyleSheet.absoluteFill} onPress={dismiss} />
      <View accessibilityViewIsModal style={[styles.body, { backgroundColor: surfaceColor(theme.isDark) }, tall && styles.tall]}>
        {children}
      </View>
    </View>
  </Surface>
}

export function Toggle({ label, value, onChange }: {
  label: string, value: boolean, onChange: (value: boolean) => void
}) {
  const theme = useTheme()
  return <SwitchRoot accessibilityLabel={label} value={value} onValueChange={onChange}
    trackColor={{true:theme['c-primary']}} />
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0007' },
  body: { maxHeight: '82%', width: '90%', maxWidth: 460, borderRadius: radius.modal,
    paddingHorizontal: space.lg, paddingVertical: space.md },
  tall: { height: '72%' },
})
