import { useEffect, useRef, useState } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { createStyle, toast } from '@/utils/tools'

import MusicList, { type MusicListType } from '../MusicList'
import { getLeaderboardSetting, saveLeaderboardSetting } from '@/utils/data'
import DrawerLayoutFixed, { type DrawerLayoutFixedType } from '@/components/common/DrawerLayoutFixed'
import HeaderBar, { type HeaderBarType, type HeaderBarProps } from './HeaderBar'
import { scaleSizeW } from '@/utils/pixelRatio'
import { useTheme } from '@/store/theme/hook'
// import { BorderWidths } from '@/theme'
// import { useTheme } from '@/store/theme/hook'
import BoardsList, { type BoardsListType, type BoardsListProps } from '../BoardsList'
import type { InitState as CommonState } from '@/store/common/state'
import settingState from '@/store/setting/state'
import { getBoardsList } from '@/core/leaderboard'
import { COMPONENT_IDS } from '@/config/constant'
import { handleCollect, handlePlay } from '../listAction'
import boardState from '@/store/leaderboard/state'


const MAX_WIDTH = scaleSizeW(200)

export default () => {
  const t = useI18n()
  const [board, setBoard] = useState<{ id: string, name: string, source: LX.OnlineSource } | null>(null)
  const [busy, setBusy] = useState<'play' | 'collect' | null>(null)
  const selection = useRef(0)
  const locked = useRef(false)
  const drawer = useRef<DrawerLayoutFixedType>(null)
  const theme = useTheme()
  const musicListRef = useRef<MusicListType>(null)
  const isUnmountedRef = useRef(false)
  const boardsListRef = useRef<BoardsListType>(null)
  const headerBarRef = useRef<HeaderBarType>(null)
  const boundInfo = useRef<{ source: LX.OnlineSource, id: string | null }>({ source: 'kw', id: null })
  // const [width, setWidth] = useState(0)

  const handleBoundChange = (source: LX.OnlineSource, id: string) => {
    musicListRef.current?.loadList(source, id)
    void saveLeaderboardSetting({
      source,
      boardId: id,
    })
  }
  const onBoundChange: BoardsListProps['onBoundChange'] = (id) => {
    ++selection.current
    const source = boundInfo.current.source
    boundInfo.current.id = id
    setBoard(null)
    void getBoardsList(source).then(list => {
      if (isUnmountedRef.current || boundInfo.current.source !== source || boundInfo.current.id !== id) return
      const item = list.find(l => l.id === id)
      if (!item) return
      setBoard({ source, id, name: item.name })
      headerBarRef.current?.setBound(source, id, item.name)
    }).catch(() => { toast(t('load_failed')) })
    handleBoundChange(source, id)
    requestAnimationFrame(() => {
      drawer.current?.closeDrawer()
    })
  }
  const playBoard = (id: string, source: LX.OnlineSource) => {
    const detail = boardState.listDetailInfo
    return handlePlay(id, detail.id === id && detail.source === source ? detail.list : undefined)
  }
  const run = (action: 'play' | 'collect', task: () => Promise<unknown>) => {
    if (locked.current) return
    locked.current = true
    setBusy(action)
    void Promise.resolve().then(task).catch(() => {
      toast(t('load_failed'))
    }).finally(() => {
      locked.current = false
      if (!isUnmountedRef.current) setBusy(null)
    })
  }
  const onPlay: BoardsListProps['onPlay'] = (id) => {
    const source = boundInfo.current.source
    run('play', () => playBoard(id, source))
  }
  const onCollect: BoardsListProps['onCollect'] = (id, name) => {
    const source = boundInfo.current.source
    run('collect', () => handleCollect(id, name, source))
  }
  const onShowBound = () => {
    requestAnimationFrame(() => {
      drawer.current?.openDrawer()
    })
  }
  const onSourceChange: HeaderBarProps['onSourceChange'] = (source) => {
    const request = ++selection.current
    void getBoardsList(source).then(list => {
      if (isUnmountedRef.current || request !== selection.current) return
      if (!list.length) return toast(t('no_item'))
      const { id, name } = list[0]
      boundInfo.current = { source, id }
      boardsListRef.current?.setList(list, id)
      headerBarRef.current?.setBound(source, id, name)
      setBoard({ source, id, name })
      handleBoundChange(source, id)
    }).catch(() => { toast(t('load_failed')) })
  }

  const navigationView = () => {
    return (
      <BoardsList
        ref={boardsListRef}
        onBoundChange={onBoundChange}
        onCollect={onCollect}
        onPlay={onPlay}
      />
    )
  }

  // const theme = useTheme()


  useEffect(() => {
    const handleFixDrawer = (id: CommonState['navActiveId']) => {
      if (id == 'nav_top') drawer.current?.fixWidth()
    }
    global.state_event.on('navActiveIdUpdated', handleFixDrawer)


    isUnmountedRef.current = false
    void getLeaderboardSetting().then(({ source, boardId }) => {
      if (isUnmountedRef.current || selection.current !== 0) return
      boundInfo.current.source = source
      boundInfo.current.id = boardId
      void getBoardsList(source).then(list => {
        if (isUnmountedRef.current || boundInfo.current.source !== source || boundInfo.current.id !== boardId) return
        const bound = list.find(l => l.id == boardId)
        if (bound) setBoard({ source, id: boardId, name: bound.name })
        boardsListRef.current?.setList(list, boardId)
        headerBarRef.current?.setBound(source, boardId, bound?.name ?? 'Unknown')
      }).catch(() => { toast(global.i18n.t('load_failed')) })
      musicListRef.current?.loadList(source, boardId)
    }).catch(() => { toast(global.i18n.t('load_failed')) })

    return () => {
      global.state_event.off('navActiveIdUpdated', handleFixDrawer)
      isUnmountedRef.current = true
    }
  }, [])


  return (
    <DrawerLayoutFixed
      ref={drawer}
      visibleNavNames={[COMPONENT_IDS.home]}
      // drawerWidth={width}
      widthPercentage={0.82}
      widthPercentageMax={MAX_WIDTH}
      drawerPosition={settingState.setting['common.drawerLayoutPosition']}
      renderNavigationView={navigationView}
      drawerBackgroundColor={theme['c-content-background']}
      style={{ elevation: 1 }}
    >
      <View style={styles.container}>
        <HeaderBar ref={headerBarRef} onShowBound={onShowBound} onSourceChange={onSourceChange} />
        {board ? (
          <View style={styles.actions}>
            {(['play', 'collect'] as const).map(action => (
              <TouchableOpacity key={action} accessibilityRole="button" disabled={busy !== null}
                style={{ ...styles.action, backgroundColor: theme[action === 'play' ? 'c-primary-alpha-800' : 'c-primary-alpha-900'] }}
                onPress={() => {
                  if (action === 'play') onPlay(board.id)
                  else onCollect(board.id, board.name)
                }}>
                <Text numberOfLines={1} color={theme['c-primary-font-active']}>
                  {busy === action ? t('loading') : action === 'play' ? t('play_all') : t('collect')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
        <MusicList ref={musicListRef} />
      </View>
    </DrawerLayoutFixed>
    // <View style={styles.container}>
    //   <LeftBar
    //     ref={leftBarRef}
    //     onChangeList={handleChangeBound}
    //   />
    //   <MusicList
    //     ref={musicListRef}
    //   />
    // </View>
  )
}

const styles = createStyle({
  actions: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  action: {
    flex: 1,
    marginHorizontal: 4,
    minHeight: 48,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    width: '100%',
    flex: 1,
    flexDirection: 'column',
    // borderTopWidth: BorderWidths.normal,
  },
  // content: {
  //   flex: 1,
  // },
})
