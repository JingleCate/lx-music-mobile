import { Surface, Button, SwitchRoot } from './gluestack'
import type { PropsWithChildren } from 'react'
import { useRef } from 'react'
import { useLibraryValue } from './library'
import { Animated, PanResponder, StyleSheet, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { radius, space, surfaceColor } from './design'

// Provider-dependent components live here. Screens only know the app-level contract.
export function Dialog({ visible, dismiss, children, tall }: PropsWithChildren<{
  visible: boolean, dismiss: () => void, tall?: boolean
}>) {
  const theme = useTheme()
  return <Surface visible={visible} animationType="fade" onRequestClose={dismiss}>
    <View style={[styles.overlay,{backgroundColor:theme.isDark?'rgba(0,0,0,0.36)':'rgba(0,0,0,0.24)'}]}>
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
    thumbColor={value ? theme['c-primary'] : theme['c-content-background']} trackColor={{true:theme['c-primary-alpha-500'], false:theme['c-border-background']}} />
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 4 },
  body: { maxHeight: '82%', width: '90%', maxWidth: 460, borderRadius: radius.modal,
    paddingHorizontal: space.lg, paddingVertical: space.md },
  tall: { height: '72%' },
})

export function Sheet({children, close, back, queue}:PropsWithChildren<{close:()=>void,back?:()=>void,queue?:boolean}>) {
  const t = useTheme()
  const motion = useLibraryValue('motion')
  const offset=useRef(new Animated.Value(0)).current
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder:(_,g)=>g.dy>5 && g.dy>Math.abs(g.dx),
    onPanResponderMove:(_,g)=>offset.setValue(Math.max(0,g.dy)),
    onPanResponderRelease:(_,g)=>{
      if (g.dy>78 || g.vy>1.1) close()
      Animated.spring(offset,{toValue:0,useNativeDriver:true}).start()
    },
    onPanResponderTerminate:()=>offset.setValue(0),
  })
  return <Surface animationType="fade" onRequestClose={back??close}>
    <View style={{flex:1,justifyContent:'flex-end'}}>
      <Button accessibilityLabel="关闭面板" onPress={close} style={[StyleSheet.absoluteFill,{backgroundColor:t.isDark?'rgba(0,0,0,0.30)':queue?'rgba(0,0,0,0.20)':'rgba(0,0,0,0.16)'}]}/>
      <Animated.View style={{height:queue?'66%':undefined,maxHeight:'82%',paddingBottom:36,backgroundColor:surfaceColor(t.isDark),borderTopLeftRadius:26,borderTopRightRadius:26,transform:[{translateY:motion?offset:0}]}}>
        <View {...pan.panHandlers} style={{height:28,alignItems:'center',justifyContent:'center'}}><View style={{width:38,height:4,borderRadius:2,backgroundColor:t['c-border-background']}}/></View>
        {children}
      </Animated.View>
    </View>
  </Surface>
}
