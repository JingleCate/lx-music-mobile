import { transitions } from './motionSpec'
import Light from './Light'
import { Surface, Button } from './gluestack'
import type { PropsWithChildren } from 'react'
import Glyph, { IconTile } from './Glyph'
import { createContext, Children, Fragment, isValidElement, useState, useRef, useEffect, type ReactNode } from 'react'
import { useLibraryValue } from './library'
import { Animated, useWindowDimensions, PanResponder, StyleSheet, View, Text, ScrollView, KeyboardAvoidingView, ActivityIndicator, processColor } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { radius, space, glass, neutral } from './design'

// Provider-dependent components live here. Screens only know the app-level contract.
export function Dialog({ visible, dismiss, children, tall, title, icon = 'information-circle-outline', danger, scroll = true }: PropsWithChildren<{
  visible: boolean, dismiss: () => void, tall?: boolean, title?: string, icon?: string, danger?: boolean, scroll?: boolean
}>) {
  const t = useTheme()
  const motion = useLibraryValue('motion')
  const enter = useRef(new Animated.Value(motion?0:1)).current
  useEffect(()=>{
    if(!visible || !motion) {enter.setValue(motion?0:1);return}
    enter.setValue(0)
    const a=Animated.timing(enter,{toValue:1,...transitions.enter,useNativeDriver:true})
    a.start()
    return ()=>{a.stop();enter.stopAnimation()}
  },[enter,visible,motion])
  const closing=useRef(false)
  useEffect(()=>{closing.current=false},[visible])
  const hide=()=>{
    if(!motion)return dismiss()
    if(closing.current)return
    closing.current=true
    Animated.timing(enter,{toValue:0,...transitions.exit,useNativeDriver:true}).start(({finished})=>{
      closing.current=false
      if(finished)dismiss()
    })
  }
  const content = <View style={{gap:space.lg}}>{children}</View>
  return <Surface visible={visible} animationType="none" onRequestClose={hide}>
    <KeyboardAvoidingView behavior="height" style={styles.overlay}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{opacity:enter,backgroundColor:t.isDark?'rgba(0,0,0,0.46)':'rgba(15,20,28,0.21)'}]}/>
      <Button accessibilityLabel="关闭弹窗" style={StyleSheet.absoluteFill} onPress={hide} />
      <Animated.View accessibilityViewIsModal style={[styles.body,glass(t.isDark), { opacity:enter,transform:[{translateY:enter.interpolate({inputRange:[0,1],outputRange:[8,0]})},{scale:enter.interpolate({inputRange:[0,1],outputRange:[0.96,1]})}] }, tall && styles.tall]}>
        <Light modal radius={radius.modal}/>
        {!!title && <View style={{flexDirection:'row',alignItems:'center',gap:space.md,marginBottom:space.lg}}>
          <IconTile icon={icon} danger={danger}/>
          <Text accessibilityRole="header" numberOfLines={2} style={{includeFontPadding:false,flex:1,lineHeight:26,fontSize:19,fontWeight:'600',color:t['c-font']}}>{title}</Text>
          <Button onPress={hide} accessibilityLabel="关闭" hitSlop={6} style={({pressed})=>({width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:pressed?neutral(t.isDark):'transparent',opacity:pressed?0.5:1})}>
            <Glyph name="x" color={t['c-font-label']} size={20}/>
          </Button>
        </View>}
        {tall || !scroll ? children : <ScrollView style={{flexGrow:0,flexShrink:1}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{content}</ScrollView>}
      </Animated.View>
    </KeyboardAvoidingView>
  </Surface>
}

export function DialogButton({label,icon,press,primary,danger,quiet,busy,disabled}:{
  label:string,icon?:string,press:()=>void,primary?:boolean,danger?:boolean,quiet?:boolean,busy?:boolean,disabled?:boolean
}) {
  const t=useTheme()
  const background = disabled ? neutral(t.isDark) : danger && quiet ? (t.isDark?'#ff68681f':'#c3242410') : danger ? '#bd3035' : primary ? t['c-primary'] : t.isDark?'#ffffff16':'#ffffffcb'
  const rgb=processColor(background)
  const bright=typeof rgb==='number' && ((rgb>>16&255)*299+(rgb>>8&255)*587+(rgb&255)*114)>148000
  const color=disabled?t['c-font-label']:danger && quiet?(t.isDark?'#ff9692':'#b42328'):primary || danger ? bright?'#101114':'#fff' : t['c-font']
  return <Button accessibilityRole="button" accessibilityLabel={label} disabled={busy||disabled} onPress={press}
    style={({pressed})=>({flexGrow:1,flexBasis:0,minWidth:58,minHeight:46,borderRadius:radius.small,borderWidth:0.8,borderColor:t.isDark||primary||danger?"#ffffff32":"#ffffffed",backgroundColor:background,opacity:pressed?0.76:1,transform:[{scale:pressed?0.97:1}],
      flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:6,paddingVertical:9})}>
    {busy?<ActivityIndicator color={color}/>:icon?<Glyph name={icon} color={color} size={18}/>:null}
    <Text style={{includeFontPadding:false,fontWeight:'600',fontSize:14,lineHeight:20,textAlign:"center",color,flexShrink:1}}>{label}</Text>
  </Button>
}

export function ChoiceRow({label, selected, press, icon}:{label:string,selected:boolean,press:()=>void,icon?:string}) {
  const t=useTheme()
  const ink=selected?t['c-primary-font-active']:t['c-font']
  return <Button accessibilityRole="radio" accessibilityState={{checked:selected}} onPress={press}
    style={({pressed})=>({minHeight:50,paddingHorizontal:14,gap:12,flexDirection:'row',alignItems:'center',borderRadius:radius.small,backgroundColor:selected?t['c-primary-alpha-800']:pressed?neutral(t.isDark):'transparent',opacity:pressed?0.72:1})}>
    {icon && <Glyph name={icon} size={21} color={ink}/>}
    <Text style={{includeFontPadding:false,flex:1,fontSize:15,color:ink,fontWeight:selected?'600':'400'}}>{label}</Text>
    <View style={{width:21,height:21,borderRadius:11,alignItems:'center',justifyContent:'center',borderWidth:selected?0:1.5,borderColor:t['c-font-label'],backgroundColor:selected?t['c-primary']:'transparent'}}>
      {selected&&<Glyph name="check" color={t.isDark?'#111':'#fff'} size={17}/>}
    </View>
  </Button>
}

export function Toggle({ label, value, onChange, disabled=false }: {
  label:string, value:boolean, onChange:(value:boolean)=>void, disabled?:boolean
}) {
  const t=useTheme()
  const motion=useLibraryValue('motion')
  const progress=useRef(new Animated.Value(value?1:0)).current
  useEffect(()=>{
    const toValue=value?1:0
    if(!motion){progress.setValue(toValue);return}
    const slide=Animated.timing(progress,{toValue,...transitions.release,useNativeDriver:true,isInteraction:false})
    slide.start()
    return ()=>slide.stop()
  },[value,motion,progress])
  return <Button accessibilityRole="switch" accessibilityLabel={label}
    accessibilityState={{checked:value,disabled}} disabled={disabled} onPress={()=>onChange(!value)}
    style={({pressed})=>({width:50,height:48,justifyContent:'center',opacity:disabled?0.45:pressed?0.84:1})}>
    <View pointerEvents="none" style={{height:30,borderRadius:15,backgroundColor:t.isDark?'#47474f':'#e5e5ea'}}>
      <Animated.View style={[StyleSheet.absoluteFill,{borderRadius:15,backgroundColor:t['c-primary'],opacity:progress}]}/>
      <Animated.View style={{position:'absolute',top:2,left:2,width:26,height:26,borderRadius:13,
        backgroundColor:'#fff',elevation:3,shadowColor:'#151521',shadowOpacity:0.2,shadowRadius:2,
        shadowOffset:{width:0,height:1},transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[0,20]})}]}}/>
    </View>
  </Button>
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 4 },
  body: { maxHeight: '82%', width: '90%', maxWidth: 460, borderRadius: radius.modal,
    paddingHorizontal: space.page, paddingVertical: space.page, elevation: 5 },
  tall: { height: '76%' },
})

export const SheetDismiss=createContext<(()=>void)|null>(null)

export function Sheet({children, close, back, queue, cover, ready=true}:PropsWithChildren<{ready?:boolean,close:()=>void,back?:()=>void,queue?:boolean,cover?:string|null}>) {
  const t = useTheme()
  const motion = useLibraryValue('motion')
  const {height}=useWindowDimensions()
  const offset=useRef(new Animated.Value(motion?1:0)).current
  const closing=useRef(false)
  const [panelHeight,measure]=useState(0)
  const measured=panelHeight>0
  useEffect(()=>{
    if(!motion){offset.setValue(0);return}
    if(!measured || !ready || closing.current)return
    const reveal=Animated.timing(offset,{toValue:0,...transitions.sheet,useNativeDriver:true})
    reveal.start()
    return ()=>reveal.stop()
  },[motion,offset,measured,ready])

  const finish=()=>{
    if(closing.current)return
    closing.current=true
    if(!motion)return close()
    Animated.timing(offset,{toValue:1,...transitions.exit,useNativeDriver:true})
      .start(({finished})=>{if(finished)close();else closing.current=false})
  }
  const restore=()=>{
    if(!motion || closing.current)return
    Animated.timing(offset,{toValue:0,...transitions.enter,useNativeDriver:true}).start()
  }
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder:(_,g)=>!closing.current && g.dy>5 && g.dy>Math.abs(g.dx),
    onPanResponderMove:(_,g)=>{if(motion)offset.setValue(Math.min(1,Math.max(0,g.dy/Math.max(1,panelHeight))))},
    onPanResponderRelease:(_,g)=>{
      if (g.dy>78 || g.vy>1.1) return finish()
      restore()
    },
    onPanResponderTerminate:restore,
  })
  return <Surface animationType="none" onRequestClose={back && back!==close?back:finish}>
    <View style={{flex:1,justifyContent:'flex-end'}}>
      <Button accessibilityLabel="关闭面板" onPress={finish} style={StyleSheet.absoluteFill}/>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{opacity:offset.interpolate({inputRange:[0,1],outputRange:[1,0]}),backgroundColor:t.isDark?'rgba(0,0,0,0.30)':queue?'rgba(0,0,0,0.20)':'rgba(0,0,0,0.16)'}]}/>
      <Animated.View onLayout={e=>{measure(Math.max(1,e.nativeEvent.layout.height))}} style={{height:queue?'70%':undefined,maxHeight:'82%',paddingBottom:space.section,...glass(t.isDark),elevation:4,borderTopLeftRadius:radius.modal,borderTopRightRadius:radius.modal,transform:[{translateY:motion?offset.interpolate({inputRange:[0,1],outputRange:[0,panelHeight || height]}):0}]}}>
        <Light modal cover={cover} topOnly radius={radius.modal}/>
        <View {...pan.panHandlers} style={{height:28,alignItems:'center',justifyContent:'center'}}><View style={{width:38,height:4,borderRadius:2,backgroundColor:t.isDark?'#ffffff27':'#15182422'}}/></View>
        <SheetDismiss.Provider value={finish}>{children}</SheetDismiss.Provider>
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
    {index > 0 && <View pointerEvents="none" style={{height:StyleSheet.hairlineWidth,opacity:0.6,marginLeft:44,backgroundColor:t['c-border-background']}}/>}
    {child}
  </Fragment>)}</>
}
