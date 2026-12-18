import { type PropsWithChildren, useEffect, useLayoutEffect, useRef } from 'react'
import { Animated, Easing } from 'react-native'
import { useLibraryValue } from './library'

export default function Entrance({children}:PropsWithChildren) {
  const motion=useLibraryValue('motion')
  const value=useRef(new Animated.Value(motion?0:1)).current
  useEffect(()=>{
    if(!motion){value.setValue(1);return}
    const transition=Animated.timing(value,{toValue:1,duration:210,easing:Easing.out(Easing.cubic),isInteraction:false,useNativeDriver:true})
    transition.start()
    return ()=>transition.stop()
  },[motion,value])
  return <Animated.View style={{flex:1,opacity:value.interpolate({inputRange:[0,1],outputRange:[0.55,1]}),
    transform:[{translateY:value.interpolate({inputRange:[0,1],outputRange:[7,0]})}]}}>{children}</Animated.View>
}

// Animate the new content in place, keeping list refs and the dock mounted.
export function Page({children,depth,inline=false,initial=false}:PropsWithChildren<{
  depth:number,inline?:boolean,initial?:boolean
}>){
  const motion=useLibraryValue('motion')
  const previous=useRef(initial ? depth-1 : depth)
  const shift=useRef(new Animated.Value(0)).current
  useLayoutEffect(()=>{
    const direction=Math.sign(depth-previous.current)
    previous.current=depth
    if(!motion || !direction){shift.setValue(0);return}
    shift.setValue(direction)
    const animation=Animated.timing(shift,{
      toValue:0,duration:direction>0?275:225,easing:Easing.out(Easing.cubic),
      useNativeDriver:true,isInteraction:false,
    })
    animation.start()
    return ()=>animation.stop()
  },[motion,depth,shift])
  const map=(outputRange:number[])=>shift.interpolate({inputRange:[-1,0,1],outputRange})
  return <Animated.View style={{flex:inline?undefined:1,opacity:map([0.58,1,0.44]),
    transform:[{translateX:map([-22,0,34])},{scale:map([0.985,1,0.97])}]}}>
    {children}
  </Animated.View>
}
