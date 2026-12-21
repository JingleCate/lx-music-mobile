import { memo, useId } from 'react'
import { requireNativeComponent, type ViewProps, Image, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { useTheme } from '@/store/theme/hook'
import { useLibraryValue } from './library'

const Frost = requireNativeComponent<ViewProps>('ChengyinFrost')

// Clip only the light layer so the shadow and controls remain outside its mask.
export default memo(function Light({cover,radius=24,topOnly=false,modal=false}:{
  cover?:string|null,radius?:number,topOnly?:boolean,modal?:boolean
}){
  const t=useTheme()
  const tint=useLibraryValue('tint')
  const id='light'+useId().replace(/[^a-z0-9]/gi,'')
  const artwork=tint && cover && /^(https?:|file:|content:|\/)/.test(cover)?cover:null
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden',
    borderTopLeftRadius:radius,borderTopRightRadius:radius,
    borderBottomLeftRadius:topOnly?0:radius,borderBottomRightRadius:topOnly?0:radius}]}>
    <Frost style={[StyleSheet.absoluteFill,{opacity:modal?(t.isDark?0.24:0.32):0.23}]}/>
    {artwork && <Image blurRadius={38} resizeMethod="resize" source={{uri:artwork.startsWith('/')?'file://'+artwork:artwork}}
      style={{...StyleSheet.absoluteFillObject,opacity:t.isDark?0.035:0.025}}/>}
    <Svg width="100%" height="100%">
      <Defs>
        {modal && <LinearGradient id={id+'frost'} x1="0%" y1="0%" x2="88%" y2="100%">
          <Stop offset="0" stopColor={t.isDark?'#9bb7d7':'#b8d6ef'} stopOpacity={t.isDark?0.10:0.32}/>
          <Stop offset="0.42" stopColor={t.isDark?'#a5bad4':'#eaf4ff'} stopOpacity={0.045}/>
          <Stop offset="0.76" stopColor={t.isDark?'#afbbd4':'#c3d4e6'} stopOpacity={t.isDark?0.04:0.16}/>
          <Stop offset="1" stopColor="#fff" stopOpacity={t.isDark?0.025:0.18}/>
        </LinearGradient>}
        <LinearGradient id={id+'edge'} x1="0%" y1="0%" x2="22%" y2="100%">
          <Stop offset="0" stopColor="#fff" stopOpacity={t.isDark?0.08:0.32}/>
          <Stop offset="0.09" stopColor="#fff" stopOpacity={t.isDark?0.025:0.15}/>
          <Stop offset="0.66" stopColor="#fff" stopOpacity={0}/>
          <Stop offset="1" stopColor="#fff" stopOpacity={t.isDark?0.025:0.18}/>
        </LinearGradient>
      </Defs>
      {modal && <Rect width="100%" height="100%" fill={'url(#'+id+'frost)'}/>}
      <Rect width="100%" height="100%" fill={'url(#'+id+'edge)'}/>
    </Svg>
  </View>
})
