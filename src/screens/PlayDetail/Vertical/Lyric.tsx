import { seekTo } from '@/core/player/seek'
import { toast } from '@/utils/tools'
import Words from '@/Chengyin/Words'
import { useLibraryValue } from '@/Chengyin/library'
import { memo, useMemo, useEffect, useRef, useCallback } from 'react'
import { Animated, Easing, Text, Pressable, View, FlatList, type FlatListProps, type LayoutChangeEvent, type NativeSyntheticEvent, type NativeScrollEvent } from 'react-native'
// import { useLayout } from '@/utils/hooks'
import { type Line, useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { createStyle } from '@/utils/tools'
// import { useComponentIds } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { setSpText } from '@/utils/pixelRatio'
import playerState from '@/store/player/state'
import PlayLine, { type PlayLineType } from '../components/PlayLine'
// import { screenkeepAwake } from '@/utils/nativeModules/utils'
// import { log } from '@/utils/log'
// import { toast } from '@/utils/tools'

type FlatListType = FlatListProps<Line>

interface LineProps {
  next?: number
  visible:boolean
  jump: (time: number) => void
  line: Line
  lineNum: number
  activeLine: number
  onLayout: (lineNum: number, height: number, width: number) => void
}
const LrcLine = memo(({ line, lineNum, activeLine, onLayout, jump, next, visible }: LineProps) => {
  const theme = useTheme()
  const lrcFontSize = useSettingValue('playDetail.vertical.style.lrcFontSize')
  const textAlign = useSettingValue('playDetail.style.align')
  const size = lrcFontSize / 10
  const selected = activeLine === lineNum
  const motion=useLibraryValue('motion')
  const large=setSpText(Math.round(size*1.15))
  const emphasis=useRef(new Animated.Value(selected?1:0)).current
  useEffect(()=>{
    const toValue=selected?1:0
    if(!motion || !visible){emphasis.setValue(toValue);return}
    const animation=Animated.timing(emphasis,{toValue,duration:240,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false})
    animation.start()
    return ()=>animation.stop()
  },[emphasis,selected,motion,visible])

  const handleLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    onLayout(lineNum, nativeEvent.layout.height, nativeEvent.layout.width)
  }


  // textBreakStrategy="simple" 用于解决某些设备上字体被截断的问题
  // https://stackoverflow.com/a/72822360
  return (
    <Pressable accessibilityRole="button" onPress={()=>jump(line.time / 1000)} style={styles.line} onLayout={handleLayout}>
      <Animated.View style={{
        alignSelf:textAlign==='left'?'flex-start':textAlign==='right'?'flex-end':'center',
        maxWidth:'100%', opacity:emphasis.interpolate({inputRange:[0,1],outputRange:[0.48,1]}),
        transform:[{scale:emphasis.interpolate({inputRange:[0,1],outputRange:[setSpText(size)/large,1]})}],
      }}>
        <Text style={{fontSize:large,lineHeight:Math.ceil(large*1.42),textAlign,
          fontWeight:selected?'800':'400',color:theme['c-font'],includeFontPadding:false}}
          textBreakStrategy="simple">
          {selected && visible ? <Words text={line.text} time={line.time} next={next}/> : line.text}
        </Text>
        {line.extendedLyrics.map((lrc,index)=><Text key={index} style={{textAlign,paddingTop:4,
          color:theme['c-font'],opacity:0.76,fontSize:large*0.73,lineHeight:Math.ceil(large*1.05)}}>{lrc}</Text>)}
      </Animated.View>
    </Pressable>
  )
}, (prevProps, nextProps) => {
  return prevProps.line===nextProps.line && prevProps.next===nextProps.next &&
    prevProps.visible===nextProps.visible && prevProps.lineNum===nextProps.lineNum &&
    (prevProps.activeLine===prevProps.lineNum)===(nextProps.activeLine===nextProps.lineNum)
})
const wait = async() => new Promise(resolve => setTimeout(resolve, 100))

export default function Lyrics({visible=true}:{visible?:boolean}) {
  const motion = useLibraryValue('motion')
  const animate = useRef(motion)
  animate.current = motion
  const lyricLines = useLrcSet()
  const { line } = useLrcPlay()
  const flatListRef = useRef<FlatList>(null)
  const playLineRef = useRef<PlayLineType>(null)
  const isPauseScrollRef = useRef(true)
  const scrollTimoutRef = useRef<NodeJS.Timeout | null>(null)
  const delayScrollTimeout = useRef<NodeJS.Timeout | null>(null)
  const lineRef = useRef({ line: -1, prevLine: -1 })
  const isFirstSetLrc = useRef(true)
  const scrollInfoRef = useRef<NativeSyntheticEvent<NativeScrollEvent>['nativeEvent'] | null>(null)
  const listLayoutInfoRef = useRef<{ spaceHeight: number, lineHeights: number[] }>({ spaceHeight: 0, lineHeights: [] })
  const isShowLyricProgressSetting = useSettingValue('playDetail.isShowLyricProgressSetting')
  const handleScrollToActive = (index = lineRef.current.line) => {
    if (index < 0) return
    if (flatListRef.current) {
      const { spaceHeight, lineHeights } = listLayoutInfoRef.current
      let offset = spaceHeight + lineHeights[index] / 2
      const sequential = lineRef.current.line - lineRef.current.prevLine === 1
      if (sequential) {
        for (let i = 0; i < index && Number.isFinite(offset); i++) offset += lineHeights[i]
      }
      if (animate.current && scrollInfoRef.current && sequential && Number.isFinite(offset)) {
        try {
          flatListRef.current.scrollToOffset({
            offset:Math.max(0,offset-scrollInfoRef.current.layoutMeasurement.height*0.42),
            animated:true,
          })
        } catch {}
      } else {
        try {
          flatListRef.current.scrollToIndex({
            index,
            animated: animate.current,
            viewPosition: 0.42,
          })
        } catch {}
      }
    }
  }

  const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollInfoRef.current = nativeEvent
    if (isPauseScrollRef.current) {
      playLineRef.current?.updateScrollInfo(nativeEvent)
    }
  }
  const handleScrollBeginDrag = () => {
    isPauseScrollRef.current = true
    playLineRef.current?.setVisible(true)
    if (delayScrollTimeout.current) {
      clearTimeout(delayScrollTimeout.current)
      delayScrollTimeout.current = null
    }
    if (scrollTimoutRef.current) {
      clearTimeout(scrollTimoutRef.current)
      scrollTimoutRef.current = null
    }
  }

  const onScrollEndDrag = () => {
    if (!isPauseScrollRef.current) return
    if (scrollTimoutRef.current) clearTimeout(scrollTimoutRef.current)
    scrollTimoutRef.current = setTimeout(() => {
      playLineRef.current?.setVisible(false)
      scrollTimoutRef.current = null
      isPauseScrollRef.current = false
      if (!playerState.isPlay) return
      handleScrollToActive()
    }, 2400)
  }


  useEffect(() => {
    return () => {
      if (delayScrollTimeout.current) {
        clearTimeout(delayScrollTimeout.current)
        delayScrollTimeout.current = null
      }
      if (scrollTimoutRef.current) {
        clearTimeout(scrollTimoutRef.current)
        scrollTimoutRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    // linesRef.current = lyricLines
    listLayoutInfoRef.current.lineHeights = []
    lineRef.current.prevLine = 0
    lineRef.current.line = 0
    if (!flatListRef.current) return
    flatListRef.current.scrollToOffset({
      offset: 0,
      animated: false,
    })
    if (!lyricLines.length) return
    playLineRef.current?.updateLyricLines(lyricLines)
    requestAnimationFrame(() => {
      if (isFirstSetLrc.current) {
        isFirstSetLrc.current = false
        setTimeout(() => {
          isPauseScrollRef.current = false
          handleScrollToActive()
        }, 100)
      } else {
        if (delayScrollTimeout.current) clearTimeout(delayScrollTimeout.current)
        delayScrollTimeout.current = setTimeout(() => {
          handleScrollToActive()
        }, 100)
      }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lyricLines])

  useEffect(() => {
    if (line < 0) { lineRef.current.line=-1; return }
    lineRef.current.prevLine = lineRef.current.line
    lineRef.current.line = line
    if (!flatListRef.current || isPauseScrollRef.current) return

    if (delayScrollTimeout.current) clearTimeout(delayScrollTimeout.current)
    const frame=requestAnimationFrame(()=>{
      if(!isPauseScrollRef.current && visible) handleScrollToActive()
    })
    return ()=>cancelAnimationFrame(frame)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line,visible])

  useEffect(() => {
    requestAnimationFrame(() => {
      playLineRef.current?.updateLayoutInfo(listLayoutInfoRef.current)
      playLineRef.current?.updateLyricLines(lyricLines)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShowLyricProgressSetting])

  const handleScrollToIndexFailed: FlatListType['onScrollToIndexFailed'] = (info) => {
    void wait().then(() => {
      handleScrollToActive(info.index)
    })
  }

  const handleLineLayout = useCallback<LineProps['onLayout']>((lineNum, height) => {
    listLayoutInfoRef.current.lineHeights[lineNum] = height
    playLineRef.current?.updateLayoutInfo(listLayoutInfoRef.current)
  }, [])

  const handleSpaceLayout = useCallback(({ nativeEvent }: LayoutChangeEvent) => {
    listLayoutInfoRef.current.spaceHeight = nativeEvent.layout.height
    playLineRef.current?.updateLayoutInfo(listLayoutInfoRef.current)
  }, [])

  const handlePlayLine = useCallback((time: number) => {
    playLineRef.current?.setVisible(false)
    if (scrollTimoutRef.current) clearTimeout(scrollTimoutRef.current)
    if (delayScrollTimeout.current) clearTimeout(delayScrollTimeout.current)
    isPauseScrollRef.current = false
    void seekTo(time).catch(()=>toast('无法跳转'))
  }, [])

  const renderItem: FlatListType['renderItem'] = ({ item, index }) => {
    return (
      <LrcLine visible={visible} next={lyricLines[index+1]?.time} jump={handlePlayLine} line={item} lineNum={index} activeLine={line} onLayout={handleLineLayout} />
    )
  }
  const getkey: FlatListType['keyExtractor'] = (item, index) => `${index}${item.text}`

  const spaceComponent = useMemo(() => (
    <View style={styles.space} onLayout={handleSpaceLayout}></View>
  ), [handleSpaceLayout])

  return (
    <>
      <FlatList
        data={lyricLines}
        renderItem={renderItem}
        keyExtractor={getkey}
        style={styles.container}
        ref={flatListRef}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={spaceComponent}
        ListFooterComponent={spaceComponent}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={onScrollEndDrag}
        onMomentumScrollEnd={onScrollEndDrag}
        fadingEdgeLength={100}
        initialNumToRender={Math.max(line + 10, 10)}
        scrollEventThrottle={16}
        onScrollToIndexFailed={handleScrollToIndexFailed}
        onScroll={handleScroll}
      />
      { isShowLyricProgressSetting ? <PlayLine ref={playLineRef} onPlayLine={handlePlayLine} /> : null }
    </>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
    paddingLeft: 20,
    paddingRight: 20,
    // backgroundColor: 'rgba(0,0,0,0.1)',
  },
  space: {
    paddingTop: '100%',
  },
  line: {
    paddingTop: 10,
    paddingBottom: 10,
    // opacity: 0,
  },
})
