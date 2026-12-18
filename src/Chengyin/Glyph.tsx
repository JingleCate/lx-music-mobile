import { View } from 'react-native'
import { symbols } from './symbols'

export default function Glyph({ name, size, color, filled = false }: {
  name: string, size: number, color: string, filled?: boolean
}) {
  const Icon = symbols[name] ?? symbols['information-circle-outline']
  const solid = (filled && name === 'heart') || ['play','pause','skip-back','skip-forward'].includes(name)
  return <View pointerEvents="none" accessible={false} style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
    <Icon size={size} color={color} strokeWidth={filled ? 2.35 : 1.9} fill={solid ? color : 'none'} />
  </View>
}
