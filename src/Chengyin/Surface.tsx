import { useEffect, useRef } from 'react'
import { Animated, Easing, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'

export function Wash({color,dark}:{color:string,dark:boolean}) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%">
      <Defs><LinearGradient id="wash" x1="0%" y1="0%" x2="100%" y2="30%">
        <Stop offset="0" stopColor={color} stopOpacity={dark?0.56:0.35}/>
        <Stop offset="1" stopColor={color} stopOpacity={dark?0.12:0.045}/>
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#wash)"/>
    </Svg>
  </View>
}

export function Flow({color,running}:{color:string,running:boolean}) {
  const phase=useRef(new Animated.Value(0)).current
  useEffect(()=>{
    if (!running) return
    const step=(toValue:number)=>Animated.timing(phase,{toValue,duration:11000,easing:Easing.inOut(Easing.sin),isInteraction:false,useNativeDriver:true})
    const loop=Animated.loop(Animated.sequence([step(1),step(0)]),{resetBeforeIteration:false})
    loop.start()
    return ()=>loop.stop()
  },[phase,running])
  return <Animated.View style={{position:'absolute',top:'-20%',left:'-30%',width:'160%',height:'140%',
    transform:[{translateX:phase.interpolate({inputRange:[0,1],outputRange:[-65,65]})},
      {translateY:phase.interpolate({inputRange:[0,1],outputRange:[-95,95]})}]}}>
    <Svg width="100%" height="100%">
      <Defs><RadialGradient id="light" cx="46%" cy="38%" rx="54%" ry="42%">
        <Stop offset="0" stopColor={color} stopOpacity={0.42}/>
        <Stop offset="1" stopColor={color} stopOpacity={0}/>
      </RadialGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#light)"/>
    </Svg>
  </Animated.View>
}

export function Reflection() {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%">
      <Defs><LinearGradient id="reflection" x1="12%" y1="0%" x2="88%" y2="100%">
        <Stop offset="0" stopColor="#fff" stopOpacity={0.03}/>
        <Stop offset="0.22" stopColor="#fff" stopOpacity={0.48}/>
        <Stop offset="0.46" stopColor="#fff" stopOpacity={0}/>
        <Stop offset="0.8" stopColor="#fff" stopOpacity={0.22}/>
        <Stop offset="1" stopColor="#fff" stopOpacity={0}/>
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#reflection)"/>
    </Svg>
  </View>
}
