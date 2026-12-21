import { useCallback, useLayoutEffect, useEffect, useMemo } from 'react'
import { BackHandler } from 'react-native'
import { Gesture } from 'react-native-gesture-handler'
import { cancelAnimation, Easing, interpolate, runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { pop } from '@/navigation'
import { control } from './design'
import { transitions } from './motionSpec'

type Dimensions={ width:number,height:number,destination:number,centerY:number,diameter:number,miniHeight:number,transfer?:boolean }

export function useDismiss(componentId:string, motion:boolean, dismiss:(()=>void)|undefined, ready:boolean,
  {width,height,destination,centerY,diameter,miniHeight,transfer=true}:Dimensions){
  const progress=useSharedValue(motion && dismiss?1:0)
  const closing=useSharedValue(false)
  const origin=useSharedValue(0)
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
    progress.value=withTiming(1,{duration:Math.max(100,duration*(1-progress.value)),easing:Easing.bezier(0.32,0,0.22,1)},done=>{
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
      .onStart(e=>{
        origin.value=e.translationY
        if(closing.value)return
        cancelAnimation(progress)
        start.value=progress.value
      })
      .onUpdate(e=>{
        if(motion && !closing.value)progress.value=Math.min(1,Math.max(0,start.value+(e.translationY-origin.value)/travel))
      })
      .onEnd((e,success)=>{
        if(closing.value)return
        const distance=e.translationY-origin.value
        if(!success || e.velocityY < -550 || !(distance>Math.min(130,travel*0.18) || (distance>24 && e.velocityY>900))){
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
  },[motion,travel,progress,closing,start,origin,finish,duration])
  const shift=(miniHeight-height)/2
  const dx=control.inset+control.ring/2-width/2
  const target=control.cover/diameter
  const sheet=useAnimatedStyle(()=>({
    transform:[{translateY:progress.value*destination}],
    opacity:interpolate(progress.value,[0,0.96,1],[1,1,0]),
  }))
  const backdrop=useAnimatedStyle(()=>({
    // Avoid a solid empty panel behind the travelling artwork.
    opacity:interpolate(progress.value,[0,0.18,0.72,0.94,1],[1,1,0.32,0.32,0]),
    transform:[{translateY:progress.value*shift},{scaleY:1+progress.value*(miniHeight/Math.max(1,height)-1)}],
  }))
  // Scale around the visible label centre, not the centre of the window.
  // Both layers must have identical screen coordinates throughout the handoff.
  const pose=()=>{
    'worklet'
    const p=progress.value
    const t=p*p*(3-2*p)
    const y=centerY-scrollY.value
    const scale=1-t+t*target
    // Ease the last stretch into the ring before the crossfade. Compensate
    // for the parent sheet translation (which follows the finger linearly).
    const dy=(destination+miniHeight/2-y)*t-destination*p
    return {x:dx*t,y,scale,dy}
  }
  const stage=useAnimatedStyle(()=>{
    const p=progress.value
    const opacity=interpolate(p,[0,0.16,0.64,1],[1,1,0,0])
    if(!transfer)return {opacity,transform:[{translateX:0},{translateY:p*shift},{scale:1-p*0.32}]}
    const a=pose()
    return {opacity,transform:[{translateX:a.x},
      {translateY:a.dy+(a.y-height/2)*(1-a.scale)},{scale:a.scale}]}
  })
  const artwork=useAnimatedStyle(()=>{
    const a=pose()
    return {opacity:interpolate(progress.value,[0,0.06,0.16,0.96,1],[0,0,1,1,0]),transform:[
      {translateX:a.x},{translateY:a.dy-scrollY.value},{scale:a.scale},
    ]}
  })
  return {gestures,close,scroll,sheet,backdrop,stage,artwork}
}
