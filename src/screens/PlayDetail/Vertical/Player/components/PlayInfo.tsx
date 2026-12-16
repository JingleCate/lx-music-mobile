import { memo, useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'

import Progress from '@/components/player/ProgressBar'
import Status from './Status'
import { usePlayMusicInfo, useProgress } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { LIST_IDS } from '@/config/constant'
import { addListMusics, getListMusics, removeListMusics } from '@/core/list'
import { useSettingValue } from '@/store/setting/hook'
import { createStyle, toast } from '@/utils/tools'
import Text from '@/components/common/Text'
import { useBufferProgress } from '@/plugins/player'

const Favorite = memo(() => {
  const { musicInfo } = usePlayMusicInfo()
  const song = musicInfo && ('progress' in musicInfo ? musicInfo.metadata.musicInfo : musicInfo)
  const position = useSettingValue('list.addMusicLocationType')
  const theme = useTheme()
  const [saved, setSaved] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const writing = useRef(false)
  const revision = useRef(0)
  const id = song?.id

  useEffect(() => {
    setSaved(null)
    if (!id) return
    const refresh = async() => {
      const request = ++revision.current
      try {
        const list = await getListMusics(LIST_IDS.LOVE)
        if (request === revision.current) setSaved(list.some(item => item.id === id))
      } catch {
        if (request === revision.current) setSaved(null)
      }
    }
    const changed = (ids: string[]) => {
      if (ids.includes(LIST_IDS.LOVE)) void refresh()
    }
    global.app_event.on('myListMusicUpdate', changed)
    void refresh()
    return () => {
      revision.current++
      global.app_event.off('myListMusicUpdate', changed)
    }
  }, [id])

  if (!song) return null
  const toggle = async() => {
    if (writing.current) return
    writing.current = true
    setBusy(true)
    const request = ++revision.current
    try {
      const list = await getListMusics(LIST_IDS.LOVE)
      const exists = list.some(item => item.id === song.id)
      if (exists) await removeListMusics(LIST_IDS.LOVE, [song.id])
      else await addListMusics(LIST_IDS.LOVE, [song], position)
      if (request === revision.current) setSaved(!exists)
    } catch {
      toast('收藏操作失败，请重试')
    } finally {
      writing.current = false
      setBusy(false)
    }
  }

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={saved ? '取消收藏' : '收藏歌曲'}
      accessibilityState={{ selected: !!saved, busy }} disabled={busy}
      onPress={() => { void toggle() }} style={styles.favorite}>
      <Text size={25} color={saved ? theme['c-primary-font-active'] : theme['c-font-label']}>{saved ? '♥' : '♡'}</Text>
    </Pressable>
  )
})

const PlayTimeCurrent = ({ timeStr }: { timeStr: string }) => {
  const theme = useTheme()
  // console.log(timeStr)
  return <Text color={theme['c-500']}>{timeStr}</Text>
}

const PlayTimeMax = memo(({ timeStr }: { timeStr: string }) => {
  const theme = useTheme()
  return <Text color={theme['c-500']}>{timeStr}</Text>
})

export default () => {
  const { maxPlayTimeStr, nowPlayTimeStr, progress, maxPlayTime } = useProgress()
  const buffered = useBufferProgress()

  // console.log('render playInfo')

  return (
    <>
      <View style={styles.heading}><View style={styles.progress}><Progress progress={progress} duration={maxPlayTime} buffered={buffered} /></View><Favorite /></View>
      <View style={styles.info}>
        <PlayTimeCurrent timeStr={nowPlayTimeStr} />
        <View style={styles.status} >
          <Status />
        </View>
        <PlayTimeMax timeStr={maxPlayTimeStr} />
      </View>
    </>
  )
}


const styles = createStyle({
  heading: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },

  favorite: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  progress: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'column',
    justifyContent: 'center',
  },
  info: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    // alignItems: 'center',
    // backgroundColor: '#ccc',
  },
  status: {
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 10,
    paddingRight: 10,
  },
})
