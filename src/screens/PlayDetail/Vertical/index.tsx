import Queue from '@/Chengyin/Queue'
import { useLibrary } from '@/Chengyin/library'
import { memo, useState, useRef, useMemo, useEffect } from 'react'
import { View, AppState, TouchableOpacity } from 'react-native'

import Text from '@/components/common/Text'
import Header from './components/Header'
// import Aside from './components/Aside'
// import Main from './components/Main'
import Player from './Player'
import PagerView, { type PagerViewOnPageSelectedEvent } from 'react-native-pager-view'
import Pic from './Pic'
import Lyric from './Lyric'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import commonState, { type InitState as CommonState } from '@/store/common/state'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'

const LyricPage = ({ activeIndex }: { activeIndex: number }) => {
  const initedRef = useRef(false)
  const lyric = useMemo(() => <Lyric />, [])
  switch (activeIndex) {
    // case 3:
    case 1:
      if (!initedRef.current) initedRef.current = true
      return lyric
    default:
      return initedRef.current ? lyric : null
  }
  // return activeIndex == 0 || activeIndex == 1 ? setting : null
}

// global.iskeep = false
export default memo(({ componentId }: { componentId: string }) => {
  const theme = useTheme()
  const pager = useRef<PagerView>(null)
  const { motion, tint } = useLibrary()
  const [color, setColor] = useState<string | null>(null)
  const [pageIndex, setPageIndex] = useState(0)
  const showLyricRef = useRef(false)

  const onPageSelected = ({ nativeEvent }: PagerViewOnPageSelectedEvent) => {
    setPageIndex(nativeEvent.position)
    showLyricRef.current = nativeEvent.position == 1
    if (showLyricRef.current) {
      screenkeepAwake()
    } else {
      screenUnkeepAwake()
    }
  }

  useEffect(() => {
    let appstateListener = AppState.addEventListener('change', (state) => {
      switch (state) {
        case 'active':
          if (showLyricRef.current && !commonState.componentIds.comment) screenkeepAwake()
          break
        case 'background':
          screenUnkeepAwake()
          break
      }
    })

    const handleComponentIdsChange = (ids: CommonState['componentIds']) => {
      if (ids.comment) screenUnkeepAwake()
      else if (showLyricRef.current && AppState.currentState == 'active') screenkeepAwake()
    }

    global.state_event.on('componentIdsUpdated', handleComponentIdsChange)

    return () => {
      global.state_event.off('componentIdsUpdated', handleComponentIdsChange)
      appstateListener.remove()
      screenUnkeepAwake()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <Header />
      <View style={styles.container}>
        {tint && color ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, left: 0, bottom: 0, backgroundColor: color, opacity: pageIndex === 0 ? 0.18 : 0.06 }} /> : null}
        <PagerView
          ref={pager}
          onPageSelected={onPageSelected}
          // onPageScrollStateChanged={onPageScrollStateChanged}
          style={styles.pagerView}
        >
          <View collapsable={false}>
            <Pic componentId={componentId} tint={tint} onColor={setColor} />
          </View>
          <View collapsable={false}>
            <LyricPage activeIndex={pageIndex} />
          </View>
          <View collapsable={false}><Queue /></View>
        </PagerView>
        <View style={styles.switcher}>
          {['封面', '歌词', '队列'].map((label, index) => {
            const selected = pageIndex === index
            return (
              <TouchableOpacity key={index} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected }}
                onPress={() => {
                  if (motion) pager.current?.setPage(index)
                  else pager.current?.setPageWithoutAnimation(index)
                }}>
                <View style={{ ...styles.label, backgroundColor: selected ? theme['c-primary-alpha-800'] : 'transparent' }}>
                  <Text size={13} numberOfLines={1} color={selected ? theme['c-primary-font-active'] : theme['c-font-label']}>{label}</Text>
                </View>
              </TouchableOpacity>
            )
          })}
        </View>
        <Player />
      </View>
    </>
  )
})

const styles = createStyle({
  container: {
    flex: 1,
    flexDirection: 'column',
  },
  switcher: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  tab: {
    flexShrink: 1,
    minHeight: 48,
    justifyContent: 'center',
  },
  label: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 18,
  },
  pagerView: {
    flex: 1,
  },
  // pageIndicator: {
  //   flex: 0,
  //   flexDirection: 'row',
  //   justifyContent: 'center',
  //   paddingTop: 10,
  //   // backgroundColor: 'rgba(0,0,0,0.1)',
  // },
  // pageIndicatorItem: {
  //   height: 3,
  //   width: '5%',
  //   marginLeft: 2,
  //   marginRight: 2,
  //   borderRadius: 2,
  // },
})
