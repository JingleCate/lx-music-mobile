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
  const previous=useRef(detail)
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
  const frame=valid && (detail || (previous.current && !scrolled.current)) ? from.current : undefined
  useLayoutEffect(()=>{
    if(!valid || (!detail && previous.current))from.current=undefined
    previous.current=detail
    return ()=>{
      token.current++
      measured.current=undefined
      clearTimeout(pending.current)
    }
  },[detail,active,width,height,motion,valid,top])
  return {capture,trackScroll,shared:!!frame,overlay:<CoverLayer frame={frame} detail={detail} top={top} active={motion && active} width={width} height={height}/>}
}

// Keep animation bookkeeping local: completion must not reconcile the whole catalog.
function CoverLayer({frame:source,detail,top,active,width,height}:{
  frame?:Frame,detail:boolean,top:number,active:boolean,width:number,height:number
}){
  const [progress]=useState(()=>new Animated.Value(0))
  const [finished,finish]=useState<boolean>()
  const closing=useRef<Frame>()
  const frame=source ?? (!detail?closing.current:undefined)
  const valid=active && frame?.width===width && frame.height===height
  useLayoutEffect(()=>{
    if(!valid){
      closing.current=undefined
      progress.setValue(0)
      finish(undefined)
      return
    }
    closing.current=detail?undefined:frame
    finish(undefined)
    const animation=Animated.timing(progress,{toValue:detail?1:0,...transitions.axis,useNativeDriver:true,isInteraction:true})
    animation.start(result=>{
      if(!result.finished)return
      if(!detail)closing.current=undefined
      finish(detail)
    })
    return ()=>animation.stop()
  },[valid,frame,detail,progress])
  if(!valid || !frame || finished===detail)return null
  const hero=heroHeight(width,height)
  // Clip the square symmetrically to the actual hero bounds. Compensate
  // inside the viewport so the artwork keeps its aspect ratio.
  const steps=Array.from({length:17},(_,i)=>i/16)
  const restore=progress.interpolate({inputRange:steps,outputRange:steps.map(p=>1/(1-p+p*hero/width))})
  const map=(a:number,b:number)=>progress.interpolate({inputRange:[0,1],outputRange:[a,b]})
  return <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
    style={{position:'absolute',top:-top,left:0,width,height:width,overflow:'hidden',zIndex:8,
      opacity:progress.interpolate({inputRange:[0,0.12,0.65,1],outputRange:[1,1,0.88,0]}),
      transform:[{translateX:map(frame.x+(frame.size-width)/2,0)},
        {translateY:map(frame.y+(frame.size-width)/2,(hero-width)/2)},
        {scale:map(frame.size/width,1)},{scaleY:map(1,hero/width)}]}}>
    <Animated.View renderToHardwareTextureAndroid style={{transform:[{scaleY:restore}]}}>
      <Art wide size={width} url={frame.url}/>
    </Animated.View>
  </Animated.View>
}
