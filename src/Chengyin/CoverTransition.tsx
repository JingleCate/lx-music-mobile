import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { Animated, View, useWindowDimensions } from 'react-native'
import { useStatusbarHeight } from '@/store/common/hook'
import { Art } from './Controls'
import { useLibraryValue } from './library'
import { transitions } from './motionSpec'

type Frame={x:number,y:number,size:number,url:string,width:number,height:number}
export type Capture=(view:View|null,url:string|null|undefined,open?:()=>void)=>void

export const heroHeight=(width:number,height:number)=>Math.round(Math.min(396,width*0.88,height*0.46))

// Keep only the thumbnail coordinates. Both routes retain their own list state.
export function useCoverTransition(detail:boolean,active:boolean){
  const motion=useLibraryValue('motion')
  const {width,height}=useWindowDimensions()
  const top=useStatusbarHeight()
  const from=useRef<Frame>()
  const scrolled=useRef(false)
  const trackScroll=useCallback((y:number)=>{scrolled.current=Math.abs(y)>2},[])
  const [progress]=useState(()=>new Animated.Value(0))
  const previous=useRef(detail)
  const returning=useRef<Frame>()
  const token=useRef(0)
  const pending=useRef<ReturnType<typeof setTimeout>>()
  const measured=useRef<{view:View,frame:Frame,time:number}>()
  // Start measuring on touch-down, before the press is committed.
  const capture:Capture=useCallback((view,url,open)=>{
    const cached=measured.current
    measured.current=undefined
    const request=++token.current
    from.current=undefined
    scrolled.current=false
    clearTimeout(pending.current)
    if(!motion || !active || !view?.measureInWindow || !url)return open?.()
    if(open && cached && cached.view===view && cached.frame.url===url && Date.now()-cached.time<350){
      from.current=cached.frame
      return open()
    }
    const finish=(origin?:Frame)=>{
      if(token.current!==request)return
      token.current++
      clearTimeout(pending.current)
      if(!open){
        if(origin)measured.current={view,frame:origin,time:Date.now()}
        return
      }
      from.current=origin
      open()
    }
    if(open)pending.current=setTimeout(()=>finish(),34)
    view.measureInWindow((x,y,size,h)=>{
      if(size>0 && Math.abs(size-h)<2 && x>=0 && x+size<=width+1 && y>=top && y+h<=height)finish({x,y,size,url,width,height})
      else finish()
    })
  },[motion,active,width,height,top])
  const valid=motion && active && from.current?.width===width && from.current.height===height
  const origin=valid && (detail || (previous.current && !scrolled.current)) ? from.current : undefined
  const frame=origin ?? (!detail && motion && active && returning.current?.width===width &&
    returning.current.height===height ? returning.current : undefined)
  useLayoutEffect(()=>{
    if(!valid || (!detail && previous.current))from.current=undefined
    returning.current=detail?undefined:frame
    previous.current=detail
    return ()=>{
      token.current++
      measured.current=undefined
      clearTimeout(pending.current)
    }
  },[detail,active,width,height,motion,valid,top,frame])
  const complete=useCallback((item:Frame)=>{
    if(returning.current===item)returning.current=undefined
  },[])
  // Keep the destination hidden until the moving image reaches its bounds.
  const reveal=frame && progress.interpolate(detail
    ? {inputRange:[0,0.90,1],outputRange:[0,0,1]}
    : {inputRange:[0,0.10,1],outputRange:[1,0,0]})
  return {capture,trackScroll,shared:!!frame,reveal,thumbnail:detail?frame?.url:undefined,
    overlay:<CoverLayer complete={complete} progress={progress} frame={frame} detail={detail} top={top} active={motion && active} width={width} height={height}/>}
}

// Keep animation bookkeeping local: completion must not reconcile the whole catalog.
function CoverLayer({complete,progress,frame,detail,top,active,width,height}:{
  complete:(item:Frame)=>void
  progress:Animated.Value
  frame?:Frame,detail:boolean,top:number,active:boolean,width:number,height:number
}){
  const [finished,finish]=useState<boolean>()
  const valid=active && frame?.width===width && frame.height===height
  useLayoutEffect(()=>{
    if(!valid){
      progress.setValue(0)
      finish(undefined)
      return
    }
    finish(undefined)
    const animation=Animated.timing(progress,{toValue:detail?1:0,...transitions.axis,useNativeDriver:true,isInteraction:true})
    animation.start(result=>{
      if(!result.finished)return
      if(!detail && frame)complete(frame)
      finish(detail)
    })
    return ()=>animation.stop()
  },[valid,frame,detail,progress,complete])
  if(!valid || !frame || finished===detail)return null
  const hero=heroHeight(width,height)
  const bounds=(a:number,b:number)=>progress.interpolate({
    inputRange:[0,0.10,0.90,1],outputRange:[a,a,b,b],
  })
  // Clip the square symmetrically to the actual hero bounds. Compensate
  // inside the viewport so the artwork keeps its aspect ratio.
  const steps=Array.from({length:17},(_,i)=>i/16)
  const restore=progress.interpolate({inputRange:steps.map(p=>0.10+p*0.80),outputRange:steps.map(p=>1/(1-p+p*hero/width)),extrapolate:"clamp"})
  return <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
    style={{position:'absolute',top:-top,left:0,width,height:width,overflow:'hidden',zIndex:8,
      opacity:progress.interpolate({inputRange:[0,0.10,0.90,1],outputRange:[detail?1:0,1,1,detail?0:1]}),
      transform:[{translateX:bounds(frame.x+(frame.size-width)/2,0)},
        {translateY:bounds(frame.y+(frame.size-width)/2,(hero-width)/2)},
        {scale:bounds(frame.size/width,1)},{scaleY:bounds(1,hero/width)}]}}>
    <Animated.View renderToHardwareTextureAndroid style={{transform:[{scaleY:restore}]}}>
      <Art wide size={width} url={frame.url}/>
    </Animated.View>
  </Animated.View>
}
