import { transitions } from './motionSpec'
import { type PropsWithChildren, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
export function Page({children,depth,shared=false,inline=false,initial=false}:PropsWithChildren<{
  depth:number,shared?:boolean,inline?:boolean,initial?:boolean
}>){
  const motion=useLibraryValue('motion')
  const previous=useRef(initial ? depth-1 : depth)
  const shift=useRef(new Animated.Value(0)).current
  useLayoutEffect(()=>{
    const direction=Math.sign(depth-previous.current)
    previous.current=depth
    if(shared || !motion || !direction){shift.setValue(0);return}
    shift.setValue(direction)
    const animation=Animated.timing(shift,{
      toValue:0,...transitions.axis,
      useNativeDriver:true,isInteraction:false,
    })
    animation.start()
    return ()=>animation.stop()
  },[motion,depth,shift,shared])
  const map=(outputRange:number[])=>shift.interpolate({inputRange:[-1,0,1],outputRange})
  return <Animated.View style={{flex:inline?undefined:1,opacity:map([0.35,1,0.35]),
    transform:[{translateX:shared?0:map([-24,0,24])}]}}>
    {children}
  </Animated.View>
}

// Preserve the native viewport and its offset even when the child is shorter.
export function RetainedPage({hidden,children,opacity}:PropsWithChildren<{hidden:boolean,opacity?:Animated.AnimatedInterpolation<number>}>){
  return <Animated.View pointerEvents={hidden?'none':'auto'} importantForAccessibility={hidden?'no-hide-descendants':'auto'}
    style={hidden?{position:'absolute',top:0,bottom:0,left:0,right:0,opacity:opacity??0}:{flex:1,opacity:opacity??1}}>
    {children}
  </Animated.View>
}

// Retain visited tabs only. Unvisited tabs should not start queries or load chunks.
export function TabScene({active,keep=false,children}:PropsWithChildren<{active:boolean,keep?:boolean}>){
  const motion=useLibraryValue('motion')
  const visited=useRef(active)
  const [mounted,retain]=useState(active)
  const alpha=useRef(new Animated.Value(active?1:0)).current
  const last=useRef(active)
  useLayoutEffect(()=>{
    if(active)visited.current=true
    const changed=last.current!==active
    last.current=active
    if(!motion || !changed){
      alpha.setValue(active?1:0)
      retain(active)
      return
    }
    if(active)retain(true)
    const fade=Animated.timing(alpha,{toValue:active?1:0,...(active?transitions.enter:transitions.exit),
      isInteraction:false,useNativeDriver:true})
    fade.start(({finished})=>{if(finished && !active)retain(false)})
    return ()=>fade.stop()
  },[alpha,active,motion])
  if(!active && !(keep && visited.current) && !(motion && mounted))return null
  return <Animated.View pointerEvents={active?'auto':'none'}
    importantForAccessibility={active?'auto':'no-hide-descendants'}
    style={{position:'absolute',left:0,right:0,top:0,bottom:0,opacity:alpha,zIndex:active?1:0}}>
    {children}
  </Animated.View>
}
