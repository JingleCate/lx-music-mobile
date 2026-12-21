import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Animated, View, useWindowDimensions } from 'react-native'
import { useStatusbarHeight } from '@/store/common/hook'
import { Art } from './Controls'
import { useLibraryValue } from './library'
import { transitions } from './motionSpec'

type Frame={x:number,y:number,size:number,url:string,width:number,height:number,top:number}
export type Capture=(view:View|null,url:string|null|undefined,open?:()=>void)=>void

export const heroHeight=(width:number,height:number)=>Math.round(Math.min(396,width*0.88,height*0.46))

// Keep only the thumbnail coordinates. Both routes retain their own list state.
export function useCoverTransition(detail:boolean,active:boolean){
  const motion=useLibraryValue('motion')
  const {width,height}=useWindowDimensions()
  const top=useStatusbarHeight()
  const host=useRef<View>(null)
  const from=useRef<Frame>()
  const scrolled=useRef(false)
  const trackScroll=useCallback((y:number)=>{scrolled.current=Math.abs(y)>2},[])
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
    const layer=host.current
    if(!motion || !active || !view?.measureInWindow || !layer?.measureInWindow || !url)return open?.()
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
    // Android subtracts visible-window insets from both measurements. Never
    // subtract the status bar from the source alone. Queue both in one batch.
    let base:{x:number,y:number,w:number,h:number}|undefined
    let tile:{x:number,y:number,size:number,h:number}|undefined
    const resolve=()=>{
      if(!base || !tile)return
      const x=tile.x-base.x,y=tile.y-base.y,size=tile.size
      if(size>0 && Math.abs(size-tile.h)<2 && x>=-1 && x+size<=base.w+1 &&
        y>=-1 && y+size<=base.h+1 && Math.abs(base.w-width)<2)
        finish({x,y,size,url,width,height,top})
      else finish()
    }
    layer.measureInWindow((x,y,w,h)=>{base={x,y,w,h};resolve()})
    view.measureInWindow((x,y,size,h)=>{tile={x,y,size,h};resolve()})
  },[motion,active,width,height,top])
  const valid=motion && active && from.current?.width===width && from.current.height===height && from.current.top===top
  const origin=valid && (detail || (previous.current && !scrolled.current)) ? from.current : undefined
  const frame=origin ?? (!detail && motion && active && returning.current?.width===width &&
    returning.current.height===height && returning.current.top===top ? returning.current : undefined)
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
  // An interrupted return may be followed immediately by a different album.
  // Isolate its native clock and load event from the previous image.
  const progress=useMemo(()=>new Animated.Value(0),[frame])
  const loading=useMemo(()=>new Animated.Value(1),[frame])
  // Only the detail fades in. Keep the original viewport behind it, including
  // while the image decodes. Back navigation immediately exposes the real list.
  const layers=useMemo(()=>({
    // Keep the real header visible if the overlay has not decoded in time.
    hero:Animated.add(loading,progress.interpolate({inputRange:[0,0.84,1],outputRange:[0,0,1]}))
      .interpolate({inputRange:[0,1],outputRange:[0,1],extrapolate:'clamp'}),
    returning:progress.interpolate({inputRange:[0,0.26,1],outputRange:[1,0.86,0.64]}),
    home:progress.interpolate({inputRange:[0,0.48,1],outputRange:[1,0.78,0]}),
    detail:progress.interpolate({inputRange:[0,0.12,0.68,1],outputRange:[0,0,0.92,1]}),
  }),[progress,loading])
  return {capture,trackScroll,shared:!!frame,host,
    anchor:<View ref={host} collapsable={false} pointerEvents="none"
      style={{position:'absolute',top:-top,bottom:0,left:0,right:0}}/>,
    hero:frame && detail?layers.hero:undefined,
    home:frame?(detail?layers.home:layers.returning):undefined,
    reveal:frame && detail?layers.detail:undefined,thumbnail:detail?frame?.url:undefined,
    overlay:<CoverLayer loading={loading} complete={complete} progress={progress} frame={frame} detail={detail}/>}
}

// Use the same decoded bitmap and native interpolation nodes in both directions.
const CoverLayer=memo(function CoverLayer({loading,complete,progress,frame,detail}:{
  loading:Animated.Value
  complete:(item:Frame)=>void
  progress:Animated.Value
  frame?:Frame,detail:boolean
}){
  const [closed,setClosed]=useState<Frame>()
  useLayoutEffect(()=>{
    if(!frame){progress.setValue(0);return}
    const animation=Animated.timing(progress,{toValue:detail?1:0,...transitions.axis,
      useNativeDriver:true,isInteraction:false})
    animation.start(({finished})=>{
      if(!finished || detail)return
      complete(frame)
      setClosed(frame)
    })
    return ()=>animation.stop()
  },[frame,detail,progress,complete])
  if(!frame || (!detail && closed===frame))return null
  return <TravellingArt detail={detail} loading={loading} key={frame.url} frame={frame} progress={progress}/>
})

const TravellingArt=memo(function TravellingArt({detail,frame,progress,loading}:{detail:boolean,frame:Frame,progress:Animated.Value,loading:Animated.Value}){
  const {width,height,top}=frame
  const ready=useCallback(()=>loading.setValue(0),[loading])
  const {bounds,restore,opening,closing}=useMemo(()=>{
    const hero=heroHeight(width,height)
    const map=(a:number,b:number)=>progress.interpolate({
      inputRange:[0,0.06,0.86,1],outputRange:[a,a,b,b],
    })
    const decoded=loading.interpolate({inputRange:[0,1],outputRange:[1,0]})
    const steps=Array.from({length:17},(_,i)=>i/16)
    return {
      bounds:{
        x:map(frame.x+(frame.size-width)/2,0),
        y:map(frame.y+(frame.size-width)/2,(hero-width)/2),
        scale:map(frame.size/width,1),clip:map(1,hero/width),
      },
      restore:progress.interpolate({inputRange:steps.map(p=>0.06+p*0.80),
        outputRange:steps.map(p=>1/(1-p+p*hero/width)),extrapolate:'clamp'}),
      closing:Animated.multiply(decoded,progress.interpolate({inputRange:[0,0.06,1],outputRange:[0,1,1]})),
      opening:Animated.multiply(decoded,
        progress.interpolate({inputRange:[0,0.06,0.86,1],outputRange:[0,1,1,0]})),
    }
  },[frame,progress,width,height,loading])
  return <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
    style={{position:'absolute',top:-top,left:0,width,height:width,overflow:'hidden',zIndex:8,
      opacity:detail?opening:closing,
      transform:[{translateX:bounds.x},{translateY:bounds.y},{scale:bounds.scale},{scaleY:bounds.clip}]}}>
    <Animated.View style={{transform:[{scaleY:restore}]}}>
      <Art wide size={width} url={frame.url} onReady={ready}/>
    </Animated.View>
  </Animated.View>
})
