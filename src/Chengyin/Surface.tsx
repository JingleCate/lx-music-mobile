import { canvas } from './design'
import { memo, useState, useEffect, useMemo, useRef, useId } from 'react'
import { Animated, Easing, StyleSheet, View, useWindowDimensions, processColor } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'

export function Wash({color,dark}:{color:string,dark:boolean}) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%">
      <Defs><LinearGradient id="wash" x1="0%" y1="0%" x2="100%" y2="30%">
        <Stop offset="0" stopColor={color} stopOpacity={dark?0.36:0.22}/>
        <Stop offset="1" stopColor={color} stopOpacity={dark?0.06:0.025}/>
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#wash)"/>
    </Svg>
  </View>
}


const cycle = 12000
export type FlowClock = {phase:number,generation:number}
const stops = Array.from({length:33},(_,i)=>i/32)

// Keep the cover hue, with adjacent shades for the two reflected lights.
function palette(color:string,dark:boolean){
  const value=processColor(color)
  const rgb=typeof value==='number'?value:parseInt(color.slice(1),16)
  const [r,g,b]=[rgb>>16&255,rgb>>8&255,rgb&255]
  const max=Math.max(r,g,b), span=max-Math.min(r,g,b)
  const hue=span<12?212:60*(max===r?(g-b)/span:max===g?2+(b-r)/span:4+(r-g)/span)
  const saturation=span<12?25:Math.min(78,45+span/4)
  return [0,42,-34].map(delta=>
    'hsl('+Math.round((hue+delta+360)%360)+', '+Math.round(saturation)+'%, '+(dark?42:60)+ '%)')
}

export const Flow=memo(function Flow({color,running,dark,clock,previous,blend}:{previous:string|null,blend:Animated.Value,clock:FlowClock,color:string,running:boolean,dark:boolean}){
  const {width,height}=useWindowDimensions()
  const id='flow'+useId().replace(/[^a-z0-9]/gi,'')
  const [phase]=useState(()=>new Animated.Value(clock.phase))
  useEffect(()=>{
    const generation=++clock.generation
    if(!running)return
    let started=Date.now()
    let live=true
    const play=()=>{
      if(!live)return
      started=Date.now()
      phase.setValue(clock.phase)
      Animated.timing(phase,{toValue:1,duration:Math.max(1,Math.round(cycle*(1-clock.phase))),
        easing:Easing.linear,isInteraction:false,useNativeDriver:true}).start(({finished})=>{
        if(finished && live){clock.phase=0;play()}
      })
    }
    play()
    return ()=>{
      live=false
      clock.phase=(clock.phase+Math.max(0,Date.now()-started)/cycle)%1
      phase.stopAnimation(value=>{
        if(clock.generation===generation && Number.isFinite(value))clock.phase=Math.max(0,value)%1
      })
    }
  },[running,phase,clock])
  const shades=useMemo(()=>palette(color,dark),[color,dark])
  const old=useMemo(()=>previous?palette(previous,dark):null,[previous,dark])
  const paths=useMemo(()=>[0,1,2].map(i=>{
    const path=(f:(angle:number)=>number)=>phase.interpolate({inputRange:stops,
      outputRange:stops.map(t=>f(2*Math.PI*((t%1)+i/3)))})
    return {
      translateX:path(a=>width*(0.5+0.43*Math.sin(a))),
      translateY:path(a=>height*([0.18,0.48,0.79][i]+0.19*Math.cos(a+(i===1?Math.PI:0)))),
      opacity:path(a=>(dark?0.46:0.39)+0.10*Math.sin(a*2)),
    }
  }),[width,height,dark,phase])
  const size=Math.min(width,height)*1.54
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden'}]}>
    {paths.map(({translateX,translateY,opacity},i)=>
      <Animated.View key={i} style={{position:'absolute',width:size,height:size,left:-size/2,top:-size/2,
        opacity,transform:[{translateX},{translateY}]}}>
        {(old?[old,shades]:[shades]).map((colors,layer)=>
          <Animated.View key={layer} style={[StyleSheet.absoluteFill,{opacity:old?(layer?blend:blend.interpolate({inputRange:[0,1],outputRange:[1,0]})):1}]}>
        <Svg width="100%" height="100%">
          <Defs><RadialGradient id={id+i+layer} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={colors[i]} stopOpacity={1}/>
            <Stop offset="0.46" stopColor={colors[i]} stopOpacity={0.6}/>
            <Stop offset="1" stopColor={colors[i]} stopOpacity={0}/>
          </RadialGradient></Defs>
          <Rect width="100%" height="100%" fill={'url(#'+id+i+layer+')'}/>
        </Svg>
          </Animated.View>)}
      </Animated.View>)}
  </View>
})

// End at exactly the same opaque color as Home's Android navigation bar.
export function NavigationFade({dark}:{dark:boolean}){
  const color=canvas(dark)
  const id='nav'+useId().replace(/[^a-z0-9]/gi,'')
  return <View pointerEvents="none" style={{position:'absolute',bottom:0,left:0,right:0,height:112}}>
    <Svg width="100%" height="100%">
      <Defs><LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
        <Stop offset="0" stopColor={color} stopOpacity={0}/>
        <Stop offset="0.4" stopColor={color} stopOpacity={0.22}/>
        <Stop offset="0.8" stopColor={color} stopOpacity={0.91}/>
        <Stop offset="0.96" stopColor={color} stopOpacity={1}/>
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill={'url(#'+id+')'}/>
    </Svg>
  </View>
}

export const GraphiteDeck = memo(function GraphiteDeck({radius}:{radius:number}) {
  const id='deck'+useId().replace(/[^a-zA-Z0-9]/g,'')
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{borderRadius:radius,overflow:'hidden'}]}>
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="12%" y1="0%" x2="88%" y2="100%">
          <Stop offset="0" stopColor="#41434a"/>
          <Stop offset=".38" stopColor="#2a2c32"/>
          <Stop offset="1" stopColor="#17181c"/>
        </LinearGradient>
        <RadialGradient id={id+'well'} cx="50%" cy="51%" rx="44%" ry="47%">
          <Stop offset=".89" stopColor="#050509" stopOpacity={0.92}/>
          <Stop offset="1" stopColor="#050509" stopOpacity={0}/>
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={'url(#'+id+')'}/>
      <Rect width="100%" height="100%" fill={'url(#'+id+'well)'}/>
    </Svg>
  </View>
})

export function Reflection() {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%">
      <Defs><LinearGradient id="reflection" x1="12%" y1="0%" x2="88%" y2="100%">
        <Stop offset="0" stopColor="#fff" stopOpacity={0.03}/>
        <Stop offset="0.22" stopColor="#fff" stopOpacity={0.48}/>
        <Stop offset="0.46" stopColor="#fff" stopOpacity={0}/>
        <Stop offset="0.8" stopColor="#fff" stopOpacity={0.22}/>
        <Stop offset="1" stopColor="#fff" stopOpacity={0}/>
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#reflection)"/>
    </Svg>
  </View>
}
