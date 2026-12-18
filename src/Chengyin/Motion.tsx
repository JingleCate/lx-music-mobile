import { type PropsWithChildren, useEffect, useRef } from 'react'
import { Animated, Easing } from 'react-native'
import { useLibraryValue } from './library'

export function Pulse({children,pressed,depth=0.92}:PropsWithChildren<{pressed:boolean,depth?:number}>) {
  const motion=useLibraryValue('motion')
  const scale=useRef(new Animated.Value(1)).current
  const interacted=useRef(false)
  useEffect(()=>{
    if(!pressed && !interacted.current) return
    interacted.current=pressed
    if(!motion){scale.setValue(1);return}
    const animation=pressed
      ? Animated.timing(scale,{toValue:depth,duration:86,easing:Easing.out(Easing.quad),useNativeDriver:true,isInteraction:false})
      : Animated.spring(scale,{toValue:1,speed:24,bounciness:5,useNativeDriver:true,isInteraction:false})
    animation.start()
    return ()=>animation.stop()
  },[motion,scale,pressed,depth])
  return <Animated.View style={{transform:[{scale}]}}>{children}</Animated.View>
}
