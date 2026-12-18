import { Surface, Button, SwitchRoot } from './gluestack'
import type { PropsWithChildren } from 'react'
import Glyph from './Glyph'
import { Children, Fragment, isValidElement, useRef, useEffect, type ReactNode } from 'react'
import { useLibraryValue } from './library'
import { Animated, PanResponder, StyleSheet, View, Text, ScrollView, KeyboardAvoidingView, ActivityIndicator, processColor } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { radius, space, surfaceColor } from './design'

// Provider-dependent components live here. Screens only know the app-level contract.
export function Dialog({ visible, dismiss, children, tall, title, icon = 'information-circle-outline', danger, scroll = true }: PropsWithChildren<{
  visible: boolean, dismiss: () => void, tall?: boolean, title?: string, icon?: string, danger?: boolean, scroll?: boolean
}>) {
  const t = useTheme()
  const motion = useLibraryValue('motion')
  const enter = useRef(new Animated.Value(1)).current
  useEffect(()=>{
    if(!visible || !motion) {enter.setValue(1);return}
    enter.setValue(0)
    const a=Animated.timing(enter,{toValue:1,duration:180,useNativeDriver:true})
    a.start()
    return ()=>a.stop()
  },[enter,visible,motion])
  const alert = t.isDark ? '#ff9692' : '#ba2929'
  const content = <View style={{gap:14}}>{children}</View>
  return <Surface visible={visible} animationType="fade" onRequestClose={dismiss}>
    <KeyboardAvoidingView behavior="height" style={[styles.overlay,{backgroundColor:t.isDark?'rgba(0,0,0,0.46)':'rgba(0,0,0,0.28)'}]}>
      <Button accessibilityLabel="关闭弹窗" style={StyleSheet.absoluteFill} onPress={dismiss} />
      <Animated.View accessibilityViewIsModal style={[styles.body, { backgroundColor: surfaceColor(t.isDark), transform:[{scale:enter.interpolate({inputRange:[0,1],outputRange:[0.95,1]})}] }, tall && styles.tall]}>
        {!!title && <View style={{flexDirection:'row',alignItems:'center',gap:12,marginBottom:16}}>
          <View style={{width:42,height:42,borderRadius:15,alignItems:'center',justifyContent:'center',backgroundColor:danger?alert+'20':t['c-primary-alpha-800']}}>
            <Glyph name={icon} color={danger?alert:t['c-primary-font-active']} size={24}/>
          </View>
          <Text accessibilityRole="header" numberOfLines={2} style={{flex:1,fontSize:19,fontWeight:'600',color:t['c-font']}}>{title}</Text>
          <Button onPress={dismiss} accessibilityLabel="关闭" hitSlop={6} style={({pressed})=>({width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:t['c-border-background'],opacity:pressed?0.5:1})}>
            <Glyph name="x" color={t['c-font']} size={19}/>
          </Button>
        </View>}
        {tall || !scroll ? children : <ScrollView style={{flexGrow:0,flexShrink:1}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{content}</ScrollView>}
      </Animated.View>
    </KeyboardAvoidingView>
  </Surface>
}

export function DialogButton({label,icon,press,primary,danger,busy,disabled}:{
  label:string,icon?:string,press:()=>void,primary?:boolean,danger?:boolean,busy?:boolean,disabled?:boolean
}) {
  const t=useTheme()
  const background = danger ? '#bd3035' : primary ? t['c-primary'] : t['c-border-background']
  const rgb=processColor(background)
  const bright=typeof rgb==='number' && ((rgb>>16&255)*299+(rgb>>8&255)*587+(rgb&255)*114)>148000
  const color=primary || danger ? bright?'#101114':'#fff' : t['c-font']
  return <Button accessibilityRole="button" accessibilityLabel={label} disabled={busy||disabled} onPress={press}
    style={({pressed})=>({flexGrow:1,flexBasis:0,minWidth:58,minHeight:48,borderRadius:15,backgroundColor:background,opacity:disabled?0.42:pressed?0.76:1,transform:[{scale:pressed?0.97:1}],
      flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,paddingHorizontal:5})}>
    {busy?<ActivityIndicator color={color}/>:icon?<Glyph name={icon} color={color} size={18}/>:null}
    <Text style={{fontWeight:'600',fontSize:14,color,flexShrink:1}}>{label}</Text>
  </Button>
}

export function ChoiceRow({label, selected, press, icon}:{label:string,selected:boolean,press:()=>void,icon?:string}) {
  const t=useTheme()
  const ink=selected?t['c-primary-font-active']:t['c-font']
  return <Button accessibilityRole="radio" accessibilityState={{checked:selected}} onPress={press}
    style={({pressed})=>({minHeight:50,paddingHorizontal:14,gap:12,flexDirection:'row',alignItems:'center',borderRadius:15,backgroundColor:selected||pressed?t['c-primary-alpha-800']:t['c-content-background'],opacity:pressed?0.72:1})}>
    {icon && <Glyph name={icon} size={21} color={ink}/>}
    <Text style={{flex:1,fontSize:15,color:ink,fontWeight:selected?'600':'400'}}>{label}</Text>
    <View style={{width:21,height:21,borderRadius:11,alignItems:'center',justifyContent:'center',borderWidth:selected?0:1.5,borderColor:t['c-font-label'],backgroundColor:selected?t['c-primary']:'transparent'}}>
      {selected&&<Glyph name="check" color={t.isDark?'#111':'#fff'} size={17}/>}
    </View>
  </Button>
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
    paddingHorizontal: space.page, paddingVertical: space.page, elevation: 10 },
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

function visibleRows(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap(child =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? visibleRows(child.props.children) : [child])
}

export function SettingRows({children}: PropsWithChildren) {
  const t = useTheme()
  return <>{visibleRows(children).map((child,index) => <Fragment key={index}>
    {index > 0 && <View pointerEvents="none" style={{height:StyleSheet.hairlineWidth,backgroundColor:t['c-border-background']}}/>}
    {child}
  </Fragment>)}</>
}
