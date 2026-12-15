import { TouchableOpacity, View } from 'react-native'
import { useKeyboard } from '@/utils/hooks'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId } from '@/store/common/hook'
import { NAV_MENUS } from '@/config/constant'
import { setNavActiveId } from '@/core/common'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { createStyle } from '@/utils/tools'
import Content from './Content'
import PlayerBar from '@/components/player/PlayerBar'

export default () => {
  return (
    <>
      <Content />
      <PlayerBar isHome />
      <BottomNav />
    </>
  )
}

const BottomNav = () => {
  const theme = useTheme()
  const active = useNavActiveId()
  const t = useI18n()
  const { keyboardShown } = useKeyboard()
  if (keyboardShown) return null

  return (
    <View style={{ ...styles.bar, backgroundColor: theme['c-content-background'] }}>
      {NAV_MENUS.map(({ id, icon }) => {
        const selected = active === id
        const color = selected ? theme['c-primary-font-active'] : theme['c-font-label']
        const label = t(id)
        return (
          <TouchableOpacity key={id} style={styles.tab} accessibilityRole="tab"
            accessibilityState={{ selected }} accessibilityLabel={label}
            onPress={() => {
              global.app_event.changeMenuVisible(false)
              if (!selected) setNavActiveId(id)
            }}>
            <View style={{ ...styles.pill, backgroundColor: selected ? theme['c-primary-alpha-800'] : 'transparent' }}>
              <Icon name={icon} color={color} size={20} />
            </View>
            <Text numberOfLines={1} size={12} color={color}>{label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

const styles = createStyle({
  bar: {
    flexDirection: 'row',
    paddingVertical: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 28,
    borderRadius: 14,
    marginBottom: 2,
  },
})
