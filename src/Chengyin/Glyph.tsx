import { iconTile } from './design'
import { useTheme } from '@/store/theme/hook'
import { View, StyleSheet } from 'react-native'
import { symbols } from './symbols'

export default function Glyph({ name, size, color, filled = false }: {
  name: string, size: number, color: string, filled?: boolean
}) {
  const Icon = symbols[name] ?? symbols['information-circle-outline']
  const solid = (filled && name === 'heart') || ['play','pause','skip-back','skip-forward'].includes(name)
  return <View pointerEvents="none" accessible={false} style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
    <Icon size={size} color={color} strokeWidth={filled ? 2.2 : 1.9} fill={solid ? color : 'none'} />
  </View>
}

export function IconTile({icon,danger=false}:{icon:string,danger?:boolean}){
  const t=useTheme()
  const ink=danger?(t.isDark?'#ff9895':'#c63f42'):t['c-primary-font-active']
  return <View style={{width:iconTile.size,height:iconTile.size,borderRadius:iconTile.radius,alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
    <View style={[StyleSheet.absoluteFill,{backgroundColor:ink,opacity:iconTile.backgroundOpacity(t.isDark)}]}/>
    <Glyph name={icon} color={ink} size={iconTile.glyph}/>
  </View>
}
