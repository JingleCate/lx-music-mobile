import { memo } from 'react'

import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { Switch, View } from 'react-native'

import CheckBox, { type CheckBoxProps } from '@/components/common/CheckBox'
import { createStyle } from '@/utils/tools'


export default memo((props: CheckBoxProps) => {
  const theme = useTheme()
  if (props.label && !props.children && !props.helpDesc && !props.helpTitle && !props.need) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 6 }}>
        <Text style={{ flex: 1, paddingRight: 12 }}>{props.label}</Text>
        <Switch accessibilityLabel={props.label} disabled={props.disabled} value={props.check}
          onValueChange={props.onChange} trackColor={{ true: theme['c-primary'] }} />
      </View>
    )
  }
  return (
    <View style={styles.container}>
      <CheckBox {...props} />
    </View>
  )
})

const styles = createStyle({
  container: {
    paddingLeft: 25,
    // marginTop: -10,
    // marginBottom: 0,
  },
})

