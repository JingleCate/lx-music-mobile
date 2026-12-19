import { transitions } from './motionSpec'
import { type PropsWithChildren, useEffect, useRef } from 'react'
import { Animated } from 'react-native'
import { useLibraryValue } from './library'

export function Pulse({children,pressed,depth=0.96}:PropsWithChildren<{pressed:boolean,depth?:number}>) {
  const motion=useLibraryValue('motion')
  const scale=useRef(new Animated.Value(1)).current
  const interacted=useRef(false)
  useEffect(()=>{
    if(!motion){interacted.current=false;scale.setValue(1);return}
    if(!pressed && !interacted.current) return
    interacted.current=pressed
    const animation=Animated.timing(scale,{
      toValue:pressed?Math.max(0.96,depth):1,
      ...(pressed?transitions.press:transitions.release),
      useNativeDriver:true,isInteraction:false,
    })
    animation.start()
    return ()=>animation.stop()
  },[motion,scale,pressed,depth])
  return <Animated.View style={{transform:[{scale}]}}>{children}</Animated.View>
}
