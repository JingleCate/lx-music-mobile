import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, BackHandler, Easing, PanResponder } from 'react-native'
import { pop } from '@/navigation'

export function useDismiss(componentId:string,height:number,motion:boolean,dismiss?:()=>void) {
  const [offset]=useState(()=>new Animated.Value(motion && dismiss ? 1 : 0))
  const closing=useRef(false)
  useEffect(()=>{
    if(!motion || !dismiss) return
    const enter=Animated.timing(offset,{toValue:0,duration:280,easing:Easing.out(Easing.cubic),useNativeDriver:false})
    enter.start()
    return ()=>enter.stop()
  },[offset,dismiss,motion])
  const result=useMemo(()=>{
    const reset=()=>{
      if(closing.current)return
      if(!motion)return offset.setValue(0)
      Animated.spring(offset,{toValue:0,useNativeDriver:false,overshootClamping:true,speed:22}).start()
    }
    const close=()=>{
      if(closing.current)return
      closing.current=true
      if(!dismiss) {
        void pop(componentId).catch(()=>{closing.current=false;reset()})
        return
      }
      if(!motion)return dismiss()
      Animated.timing(offset,{toValue:1,duration:260,easing:Easing.out(Easing.cubic),useNativeDriver:false})
        .start(({finished})=>{if(finished)dismiss();else closing.current=false})
    }
    const drag=PanResponder.create({
      onMoveShouldSetPanResponderCapture:(_,g)=>!closing.current && g.numberActiveTouches===1 && g.dy>12 && g.dy>Math.abs(g.dx)*1.6,
      onPanResponderGrant:()=>offset.stopAnimation(),
      onPanResponderMove:(_,g)=>{if(motion)offset.setValue(Math.max(0,Math.min(1,g.dy/Math.max(1,height))))},
      onPanResponderRelease:(_,g)=>{
        if(g.dy>Math.min(130,height*0.18)||(g.dy>34 && g.vy>0.9))close()
        else reset()
      },
      onPanResponderTerminate:reset,
    })
    return {offset,close,handlers:drag.panHandlers}
  },[componentId,height,motion,offset,dismiss])
  useEffect(()=>{
    if(!dismiss)return
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{result.close();return true})
    return ()=>sub.remove()
  },[dismiss,result])
  return result
}
