import { memo, useId } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'
import { useTheme } from '@/store/theme/hook'
import { useLibraryValue } from './library'

// Clip only the light layer so the shadow and controls remain outside its mask.
export default memo(function Light({cover,radius=24,dock=false,topOnly=false}:{
  cover?:string|null,radius?:number,dock?:boolean,topOnly?:boolean
}){
  const t=useTheme()
  const tint=useLibraryValue('tint')
  const id='light'+useId().replace(/[^a-z0-9]/gi,'')
  const artwork=tint && cover && /^(https?:|file:|content:|\/)/.test(cover)?cover:null
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill,{overflow:'hidden',
    borderTopLeftRadius:radius,borderTopRightRadius:radius,
    borderBottomLeftRadius:topOnly?0:radius,borderBottomRightRadius:topOnly?0:radius}]}>
    {artwork && <Image blurRadius={24} resizeMethod="resize" source={{uri:artwork.startsWith('/')?'file://'+artwork:artwork}}
      style={{...StyleSheet.absoluteFillObject,opacity:t.isDark?0.16:0.095}}/>}
    <Svg width="100%" height="100%">
      <Defs>
        <RadialGradient id={id} cx="9%" cy={dock?'18%':'0%'} rx={dock?'66%':'88%'} ry={dock?'86%':'55%'}>
          <Stop offset="0" stopColor={t['c-primary']} stopOpacity={t.isDark?0.21:dock?0.14:0.10}/>
          <Stop offset="1" stopColor={t['c-primary']} stopOpacity={0}/>
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={'url(#'+id+')'}/>
    </Svg>
  </View>
})
