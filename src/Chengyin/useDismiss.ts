import { useCallback, useLayoutEffect, useEffect, useMemo } from 'react'
import { BackHandler } from 'react-native'
import { Gesture } from 'react-native-gesture-handler'
import { cancelAnimation, Easing, interpolate, runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { pop } from '@/navigation'
import { control } from './design'
import { transitions } from './motionSpec'

type Dimensions={ width:number,height:number,destination:number,centerY:number,diameter:number,miniHeight:number }

export function useDismiss(componentId:string, motion:boolean, dismiss:(()=>void)|undefined, ready:boolean,
  {width,height,destination,centerY,diameter,miniHeight}:Dimensions){
  const progress=useSharedValue(motion && dismiss?1:0)
  const closing=useSharedValue(false)
  const start=useSharedValue(0)
  const scrollY=useSharedValue(0)
  const scroll=useAnimatedScrollHandler(event=>{scrollY.value=event.contentOffset.y})
  const duration=transitions.playerClose.duration
  const travel=Math.max(1,destination)
  const finish=useCallback(()=>{
    if(dismiss)dismiss()
    else void pop(componentId).catch(()=>{closing.value=false;progress.value=0})
  },[dismiss,componentId,closing,progress])
  const close=useCallback(()=>{
    if(closing.value)return
    closing.value=true
    if(!motion || !dismiss)return finish()
    progress.value=withTiming(1,{duration,easing:Easing.bezier(0.32,0,0.22,1)},done=>{
      if(done)runOnJS(finish)()
    })
  },[motion,dismiss,progress,closing,duration,finish])
  useLayoutEffect(()=>{
    if(!ready || closing.value)return
    progress.value=motion && dismiss?withTiming(0,{duration:transitions.playerOpen.duration,easing:Easing.bezier(0.22,0.05,0.15,1)}):0
  },[ready,motion,dismiss,progress,closing])
  useEffect(()=>()=>cancelAnimation(progress),[progress])
  useEffect(()=>{
    if(!dismiss)return
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{close();return true})
    return ()=>sub.remove()
  },[dismiss,close])
  const gestures=useMemo(()=>{
    const pan=()=>Gesture.Pan().maxPointers(1).activeOffsetY(12).failOffsetX([-14,14])
      .onStart(()=>{
        if(closing.value)return
        cancelAnimation(progress)
        start.value=progress.value
      })
      .onUpdate(e=>{
        if(motion && !closing.value)progress.value=Math.min(1,Math.max(0,start.value+e.translationY/travel))
      })
      .onEnd((e,success)=>{
        if(closing.value)return
        if(!success || !(e.translationY>Math.min(130,travel*0.18) || (e.translationY>34 && e.velocityY>900))){
          progress.value=withTiming(0,{duration:motion?200:0})
          return
        }
        closing.value=true
        if(!motion){runOnJS(finish)();return}
        const ms=Math.max(110,(1-progress.value)*Math.min(duration,travel*1000/Math.max(1,e.velocityY)))
        progress.value=withTiming(1,{duration:ms,easing:Easing.out(Easing.cubic)},done=>{
          if(done)runOnJS(finish)()
        })
      })
    return {header:pan(),deck:pan()}
  },[motion,travel,progress,closing,start,finish,duration])
  const shift=(miniHeight-height)/2
  const dx=control.inset+control.ring/2-width/2
  const target=control.cover/diameter
  const sheet=useAnimatedStyle(()=>({
    transform:[{translateY:progress.value*destination}],
    opacity:interpolate(progress.value,[0,0.94,1],[1,1,0]),
  }))
  const backdrop=useAnimatedStyle(()=>({
    opacity:interpolate(progress.value,[0,0.78,1],[1,1,0]),
    transform:[{translateY:progress.value*shift},{scaleY:1+progress.value*(miniHeight/Math.max(1,height)-1)}],
  }))
  const stage=useAnimatedStyle(()=>({
    opacity:interpolate(progress.value,[0,0.14,0.66,1],[1,1,0,0]),
    transform:[{translateY:progress.value*shift},{scale:1-progress.value*0.32}],
  }))
  const embedded=useAnimatedStyle(()=>({opacity:Math.max(0,1-progress.value*40)}))
  const artwork=useAnimatedStyle(()=>{
    const p=progress.value
    return {opacity:interpolate(p,[0,0.025,0.89,1],[0,1,1,0]),transform:[
      {translateX:interpolate(p,[0,0.18,0.55,0.88,1],[0,dx*0.05,dx*0.44,dx*0.93,dx])},
      {translateY:p*(miniHeight/2-centerY)-scrollY.value*(1-p)},
      {scale:interpolate(p,[0,0.32,0.88,1],[1,0.87,target+0.06,target])},
    ]}
  })
  return {gestures,close,scroll,sheet,backdrop,stage,embedded,artwork}
}
