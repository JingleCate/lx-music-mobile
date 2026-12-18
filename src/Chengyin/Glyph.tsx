import { Text } from 'react-native'
import { symbols } from './symbols'

export default function Glyph({ name, size, color, filled = false }: {
  name: string, size: number, color: string, filled?: boolean
}) {
  const solid = filled || ['play','pause','skip-back','skip-forward'].includes(name)
  return <Text accessible={false} allowFontScaling={false} style={{
    fontFamily: solid ? 'ChengyinRounded1' : 'ChengyinRounded0',
    color, fontSize:size, lineHeight:size, width:size, height:size,
    textAlign:'center', includeFontPadding:false,
  }}>{String.fromCodePoint(symbols[name] ?? symbols['information-circle-outline'])}</Text>
}
