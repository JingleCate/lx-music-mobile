import { memo, useId } from 'react'
import { requireNativeComponent, type ViewProps, Image, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { useTheme } from '@/store/theme/hook'
import { useLibraryValue } from './library'

const Frost = requireNativeComponent<ViewProps>('ChengyinFrost')

// Clip only the light layer so the shadow and controls remain outside its mask.
export default memo(function Light({cover,radius=24,topOnly=false}:{
  cover?:string|null,radius?:number,topOnly?:boolean
}){
  const t=useTheme()
  const tint=useLibraryValue('tint')
  const id='light'+useId().replace(/[^a-z0-9]/gi,'')
  const artwork=tint && cover && /^(https?:|file:|content:|\/)/.test(cover)?cover:null
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden',
    borderTopLeftRadius:radius,borderTopRightRadius:radius,
    borderBottomLeftRadius:topOnly?0:radius,borderBottomRightRadius:topOnly?0:radius}]}>
    <Frost style={[StyleSheet.absoluteFill,{opacity:t.isDark?0.16:0.24}]}/>
    {artwork && <Image blurRadius={24} resizeMethod="resize" source={{uri:artwork.startsWith('/')?'file://'+artwork:artwork}}
      style={{...StyleSheet.absoluteFillObject,opacity:t.isDark?0.16:0.095}}/>}
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id+'edge'} x1="0%" y1="0%" x2="22%" y2="100%">
          <Stop offset="0" stopColor="#fff" stopOpacity={t.isDark?0.12:0.52}/>
          <Stop offset="0.09" stopColor="#fff" stopOpacity={t.isDark?0.025:0.15}/>
          <Stop offset="0.66" stopColor="#fff" stopOpacity={0}/>
          <Stop offset="1" stopColor="#fff" stopOpacity={t.isDark?0.04:0.32}/>
        </LinearGradient>
        <RadialGradient id={id} cx="9%" cy="0%" rx="88%" ry="55%">
          <Stop offset="0" stopColor={t['c-primary']} stopOpacity={t.isDark?0.11:0.045}/>
          <Stop offset="1" stopColor={t['c-primary']} stopOpacity={0}/>
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={'url(#'+id+')'}/>
      <Rect width="100%" height="100%" fill={'url(#'+id+'edge)'}/>
    </Svg>
  </View>
})
