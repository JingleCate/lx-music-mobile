import { useState, useEffect } from 'react'
import StatusBar from '@/components/common/StatusBar'
import Home from '@/Chengyin/Home'
import { useHistory } from '@/Chengyin/library'
import { setActiveList } from '@/core/list'
import { type NAV_ID_Type } from '@/config/constant'
import { TouchableOpacity, View } from 'react-native'
import { useKeyboard } from '@/utils/hooks'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId } from '@/store/common/hook'
import { VERTICAL_MENUS } from '@/config/constant'
import { setNavActiveId } from '@/core/common'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { createStyle } from '@/utils/tools'
import Content from './Content'
import PlayerBar from '@/components/player/PlayerBar'

export default () => {
  const [home, setHome] = useState(true)
  useHistory()
  useEffect(() => {
    const leave = () => { setHome(false) }
    global.state_event.on('navActiveIdUpdated', leave)
    return () => { global.state_event.off('navActiveIdUpdated', leave) }
  }, [])
  const navigate = (id: NAV_ID_Type) => {
    setHome(false)
    setNavActiveId(id)
  }
  return (
    <>
      {home ? <StatusBar /> : null}
      {home ? <Home search={() => { navigate('nav_search') }} open={id => {
        setActiveList(id)
        navigate('nav_love')
      }} /> : null}
      {!home ? <Content /> : null}
      <PlayerBar isHome={!home} />
      <BottomNav home={home} setHome={setHome} />
    </>
  )
}

const BottomNav = ({ home, setHome }: { home: boolean, setHome: (visible: boolean) => void }) => {
  const theme = useTheme()
  const active = useNavActiveId()
  const t = useI18n()
  const { keyboardShown } = useKeyboard()
  if (keyboardShown) return null

  return (
    <View style={{ ...styles.bar, backgroundColor: theme['c-content-background'] }}>
      <TouchableOpacity accessibilityRole="tab" accessibilityState={{ selected: home }} style={styles.tab}
        onPress={() => { global.app_event.changeMenuVisible(false); setHome(true) }}>
        <View style={{ ...styles.pill, backgroundColor: home ? theme['c-primary-alpha-800'] : 'transparent' }}>
          <Text size={20} color={home ? theme['c-primary-font-active'] : theme['c-font-label']}>⌂</Text>
        </View>
        <Text size={12} color={home ? theme['c-primary-font-active'] : theme['c-font-label']}>聆听</Text>
      </TouchableOpacity>
      {VERTICAL_MENUS.map(({ id, icon }) => {
        const selected = !home && active === id
        const color = selected ? theme['c-primary-font-active'] : theme['c-font-label']
        const label = id === 'nav_love' ? '音乐库' : t(id)
        return (
          <TouchableOpacity key={id} style={styles.tab} accessibilityRole="tab"
            accessibilityState={{ selected }} accessibilityLabel={label}
            onPress={() => {
              global.app_event.changeMenuVisible(false)
              setHome(false)
              if (active !== id) setNavActiveId(id)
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
