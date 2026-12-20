import { useLayoutEffect, useRef, useState } from 'react'
import { Animated, View, useWindowDimensions } from 'react-native'
import { useStatusbarHeight } from '@/store/common/hook'
import { Art } from './Controls'
import { useLibraryValue } from './library'
import { transitions } from './motionSpec'

type Frame={x:number,y:number,size:number,url:string,width:number,height:number}
export type Capture=(view:View|null,url:string|null|undefined,open:()=>void)=>void

// Keep only the thumbnail coordinates. Both routes retain their own list state.
export function useCoverTransition(detail:boolean,active:boolean){
  const motion=useLibraryValue('motion')
  const {width,height}=useWindowDimensions()
  const top=useStatusbarHeight()
  const [progress]=useState(()=>new Animated.Value(0))
  const from=useRef<Frame>()
  const [frame,show]=useState<Frame>()
  const previous=useRef(detail)
  const token=useRef(0)
  const transition=useRef<Animated.CompositeAnimation>()
  const pending=useRef<ReturnType<typeof setTimeout>>()
  const capture:Capture=(view,url,open)=>{
    const request=++token.current
    from.current=undefined
    clearTimeout(pending.current)
    if(!motion || !view?.measureInWindow || !url)return open()
    const finish=(origin?:Frame)=>{
      if(token.current!==request)return
      token.current++
      clearTimeout(pending.current)
      from.current=origin
      open()
    }
    pending.current=setTimeout(()=>finish(),100)
    view.measureInWindow((x,y,size,h)=>{
      if(size>0 && h>0 && y>=top && y+h<=height)finish({x,y,size,url,width,height})
      else finish()
    })
  }
  useLayoutEffect(()=>{
    const changed=previous.current!==detail
    previous.current=detail
    const origin=from.current
    if(!motion || !active || !origin || width!==origin.width || height!==origin.height){
      from.current=undefined
      show(undefined)
      progress.setValue(0)
    }else if(changed){
      show(origin)
      transition.current=Animated.timing(progress,{toValue:detail?1:0,...transitions.axis,useNativeDriver:true,isInteraction:false})
      transition.current.start(({finished})=>{
        if(!finished)return
        show(undefined)
        if(!detail)from.current=undefined
      })
    }
    return ()=>{
      token.current++
      clearTimeout(pending.current)
      transition.current?.stop()
    }
  },[detail,active,width,height,motion,progress])
  const hero=Math.round(Math.min(396,width*0.88,height*0.46))
  const map=(a:number,b:number)=>progress.interpolate({inputRange:[0,1],outputRange:[a,b]})
  const overlay=frame && <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
    style={{position:'absolute',top:-top,left:0,width,height:width,overflow:'hidden',zIndex:8,
      opacity:progress.interpolate({inputRange:[0,0.12,0.65,1],outputRange:[0.85,1,0.95,0]}),
      transform:[{translateX:map(frame.x+(frame.size-width)/2,0)},
        {translateY:map(frame.y+(frame.size-width)/2,(hero-width)/2)},
        {scale:map(frame.size/width,1)}]}}>
    <Art size={width} url={frame.url}/>
  </Animated.View>
  return {capture,overlay}
}
