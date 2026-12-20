import { SettingTitle } from './Controls'
import { Button } from './gluestack'
import { SettingRows, Toggle } from './ui'
import { View } from 'react-native'
import Glyph from './Glyph'
import { Label, row } from './Controls'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { applyTheme } from '@/core/theme'
import { getTheme } from '@/theme/themes'
import { change, useLibraryValue } from './library'
import { defaultAccent, palette } from './logic'

export default function Appearance() {
  const theme = useTheme()
  const prefs = { accent: useLibraryValue('accent'), motion: useLibraryValue('motion'), tint: useLibraryValue('tint') }
  const auto = useSettingValue('common.isAutoTheme')
  const id = useSettingValue('theme.id')
  const mode = auto ? 2 : theme.isDark ? 1 : 0
  const select = (i: number) => {
    updateSetting({ 'common.isAutoTheme': i === 2, 'theme.id': i === 1 ? 'black' : id === 'black' || theme.isDark ? 'blue' : id })
    void getTheme().then(applyTheme)
  }
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8, paddingTop:16,paddingBottom:12 }}>
        {['浅色', '深色', '跟随系统'].map((name, i) => (
          <Button key={name} accessibilityRole="radio" accessibilityState={{ checked: mode === i }}
            style={{ flex: 1, alignItems: 'center',gap:8 }} onPress={() => { select(i) }}>
            <View style={{ width: '100%', borderRadius: 12, borderWidth: 1.5, overflow: 'hidden', flexDirection: 'row',
              borderColor: mode === i ? theme['c-primary'] : theme.isDark?'#3a3a40':'#e8e9ed' }}>
              {(i === 2 ? [0, 1] : [i]).map(dark => (
                <View key={dark} style={{ flex: 1, padding: 8, backgroundColor: dark ? '#101012' : '#f7f7f8' }}>
                  <View style={{ height: 5, width: '60%', backgroundColor: theme['c-primary'], borderRadius: 4 }} />
                  {[1, 2].map(k => <View key={k} style={{ height: 9, marginTop: 4, borderRadius: 4, backgroundColor: dark ? '#333336' : '#e6e6ea' }} />)}
                </View>
              ))}
            </View>
            <Label size={13} lines={2} bold={mode===i} active={mode===i}>{name}</Label>
          </Button>
        ))}
      </View>
      <View style={{paddingTop:4,paddingBottom:8}}>
      <View style={[row,{justifyContent:'space-between'}]}>
        <Label medium>主题色</Label>
        <Label size={13} muted>{(palette[prefs.accent ?? defaultAccent] ?? palette[defaultAccent])[0]}</Label>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {palette.map(([name, light, dark], i) => {
          const selected = (prefs.accent != null && palette[prefs.accent] ? prefs.accent : defaultAccent) === i
          return (
            <Button key={name} accessibilityLabel={name} accessibilityRole="radio" accessibilityState={{ checked: selected }}
              onPress={() => { change(() => ({ accent: i })) }} style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{padding:3,borderRadius:18,borderWidth:1.5,borderColor:selected?theme['c-primary']:'transparent'}}>
                <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.isDark ? dark : light }}>
                  {selected ? <Glyph name="check" size={17} color={theme.isDark || i===3 || i===4 ? '#101012' : '#fff'}/> : null}
                </View>
              </View>
            </Button>
          )
        })}
      </View>
      </View>
      <View style={{height:1,backgroundColor:theme['c-border-background'],opacity:0.6}}/>
      <SettingRows>
      {(['tint', 'motion'] as const).map(key => (
        <View key={key} style={{ flexDirection: 'row', minHeight: 56, alignItems: 'center', justifyContent: 'space-between' }}>
          <SettingTitle icon={key==='motion'?'pulse-outline':'color-palette-outline'} title={key==='motion'?'减少动效':'封面取色'}/>
          <Toggle label={key === 'motion' ? '减少动效' : '封面取色'} value={key === 'motion' ? !prefs.motion : prefs.tint} onChange={value => { change(() => ({ [key]: key === 'motion' ? !value : value })) }} />
        </View>
      ))}
    </SettingRows>
    </>
  )
}
