import { type PropsWithChildren, useEffect, useRef } from 'react'
import Animated, { Easing, useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated'
import { transitions } from './motionSpec'
import { useLibraryValue } from './library'

export function Pulse({children,pressed,depth=0.96}:PropsWithChildren<{pressed:boolean,depth?:number}>) {
  const motion=useLibraryValue('motion')
  const interacted=useRef(false)
  const scale=useSharedValue(1)
  useEffect(()=>{
    if(!motion){scale.value=1;return}
    const target=pressed?Math.max(0.96,depth):1
    if(!pressed && !interacted.current)return
    interacted.current=pressed
    scale.value=withTiming(target,{
      duration:(pressed?transitions.press:transitions.release).duration,
      easing:Easing.bezier(0.2,0,0.2,1),
    })
  },[motion,scale,pressed,depth])
  const style=useAnimatedStyle(()=>({transform:[{scale:scale.value}]}))
  return <Animated.View style={style}>{children}</Animated.View>
}
