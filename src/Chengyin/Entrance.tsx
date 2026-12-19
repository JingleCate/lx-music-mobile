import { transitions } from './motionSpec'
import { type PropsWithChildren, useEffect, useLayoutEffect, useRef } from 'react'
import { Animated } from 'react-native'
import { useLibraryValue } from './library'

export default function Entrance({children}:PropsWithChildren) {
  const motion=useLibraryValue('motion')
  const value=useRef(new Animated.Value(motion?0:1)).current
  useEffect(()=>{
    if(!motion){value.setValue(1);return}
    const transition=Animated.timing(value,{toValue:1,...transitions.enter,isInteraction:false,useNativeDriver:true})
    transition.start()
    return ()=>transition.stop()
  },[motion,value])
  return <Animated.View style={{flex:1,opacity:value.interpolate({inputRange:[0,1],outputRange:[0.55,1]}),
    transform:[{translateY:value.interpolate({inputRange:[0,1],outputRange:[7,0]})}]}}>{children}</Animated.View>
}

// Animate the new content in place, keeping list refs and the dock mounted.
export function Page({children,depth,inline=false,initial=false,tabs=false}:PropsWithChildren<{
  depth:number,inline?:boolean,initial?:boolean,tabs?:boolean
}>){
  const motion=useLibraryValue('motion')
  const previous=useRef(initial ? depth-1 : depth)
  const shift=useRef(new Animated.Value(0)).current
  useLayoutEffect(()=>{
    const direction=Math.sign(depth-previous.current)
    previous.current=depth
    if(!motion || !direction){shift.setValue(0);return}
    shift.setValue(tabs?1:direction)
    const animation=Animated.timing(shift,{
      toValue:0,...(tabs?transitions.enter:transitions.axis),
      useNativeDriver:true,isInteraction:false,
    })
    animation.start()
    return ()=>animation.stop()
  },[motion,depth,shift,tabs])
  const map=(outputRange:number[])=>shift.interpolate({inputRange:[-1,0,1],outputRange})
  if(tabs)return <Animated.View style={{flex:1,opacity:map([1,1,0.68]),transform:[{scale:map([1,1,0.98])}]}}>
    {children}
  </Animated.View>
  return <Animated.View style={{flex:inline?undefined:1,opacity:map([0.35,1,0.35]),
    transform:[{translateX:map([-30,0,30])}]}}>
    {children}
  </Animated.View>
}
