import { transitions } from './motionSpec'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, BackHandler, PanResponder } from 'react-native'
import { pop } from '@/navigation'

export function useDismiss(componentId:string,height:number,motion:boolean,dismiss?:()=>void,ready=true) {
  const [offset]=useState(()=>new Animated.Value(motion && dismiss ? 1 : 0))
  const closing=useRef(false)
  const entered=useRef(false)
  useEffect(()=>{
    if(!motion || !dismiss){entered.current=true;offset.setValue(0);return}
    if(!ready || entered.current || closing.current)return
    const enter=Animated.timing(offset,{toValue:0,...transitions.playerOpen,useNativeDriver:true,isInteraction:false})
    enter.start(({finished})=>{if(finished)entered.current=true})
    return ()=>enter.stop()
  },[offset,dismiss,motion,ready])
  const result=useMemo(()=>{
    const reset=()=>{
      if(closing.current)return
      if(!motion)return offset.setValue(0)
      Animated.timing(offset,{toValue:0,...transitions.enter,useNativeDriver:true,isInteraction:false}).start()
    }
    const close=(distance=0)=>{
      if(closing.current)return
      closing.current=true
      if(!dismiss) {
        void pop(componentId).catch(()=>{closing.current=false;reset()})
        return
      }
      if(!motion)return dismiss()
      Animated.timing(offset,{toValue:1,...transitions.playerClose,duration:Math.max(transitions.press.duration,Math.round(transitions.playerClose.duration*(1-distance))),useNativeDriver:true,isInteraction:false})
        .start(({finished})=>{if(finished)dismiss();else closing.current=false})
    }
    let start=0, delta=0, dragging=false, synced=false
    const clamp=(value:number)=>Math.max(0,Math.min(1,value))
    const drag=PanResponder.create({
      onMoveShouldSetPanResponderCapture:(_,g)=>!closing.current && g.numberActiveTouches===1 && g.dy>12 && g.dy>Math.abs(g.dx)*1.6,
      onPanResponderGrant:()=>{
        dragging=true
        synced=false
        start=delta=0
        offset.stopAnimation(value=>{
          if(!dragging)return
          synced=true
          start=value
          offset.setValue(clamp(start+delta))
        })
      },
      onPanResponderMove:(_,g)=>{
        delta=g.dy/Math.max(1,height)
        if(motion && synced)offset.setValue(clamp(start+delta))
      },
      onPanResponderRelease:(_,g)=>{
        dragging=false
        if(g.dy>Math.min(130,height*0.18)||(g.dy>34 && g.vy>0.9))close(clamp(start+delta))
        else reset()
      },
      onPanResponderTerminate:()=>{dragging=false;reset()},
    })
    return {offset,close:()=>close(),handlers:drag.panHandlers}
  },[componentId,height,motion,offset,dismiss])
  useEffect(()=>{
    if(!dismiss)return
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{result.close();return true})
    return ()=>sub.remove()
  },[dismiss,result])
  return result
}
