import { Button, Surface, SwitchRoot } from '@/Chengyin/gluestack'
import { forwardRef, useImperativeHandle, useState } from 'react'
import { ScrollView, View } from 'react-native'
import Slider from '@react-native-community/slider'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { sleepLabel } from '@/Chengyin/logic'
import { cancelTimeoutExit, startTimeoutExit, stopTimeoutExit, useTimeoutExitTimeInfo } from '@/core/player/timeoutExit'

export const useTimeInfo = () => {
  const { time, isPlayedStop } = useTimeoutExitTimeInfo()
  return { active: time >= 0 || isPlayedStop, isPlayedStop, time }
}

export interface TimeoutExitEditModalType {
  show: () => void
}
interface TimeoutExitEditModalProps {
  timeInfo: ReturnType<typeof useTimeInfo>
}

export default forwardRef<TimeoutExitEditModalType, TimeoutExitEditModalProps>(({ timeInfo }, ref) => {
  const theme = useTheme()
  const saved = useSettingValue('player.timeoutExit')
  const finish = useSettingValue('player.timeoutExitPlayed')
  const [minutes, setMinutes] = useState(30)
  const [visible, setVisible] = useState(false)
  const close = () => { setVisible(false) }
  useImperativeHandle(ref, () => ({
    show() {
      setMinutes(Math.max(1, Math.min(1440, Math.round(Number(saved)) || 30)))
      setVisible(true)
    },
  }), [saved])
  if (!visible) return null
  const when = new Date(Date.now() + minutes * 60000)
  const clock = [when.getHours(), when.getMinutes()].map(n => String(n).padStart(2, '0')).join(':')
  const submit = (start: boolean) => {
    stopTimeoutExit()
    cancelTimeoutExit()
    if (start) {
      updateSetting({ 'player.timeoutExit': String(minutes) })
      startTimeoutExit(minutes * 60)
    }
    close()
  }
  const accent = theme['c-primary']
  const soft = theme['c-primary-alpha-900']
  const ink = theme.isDark ? '#101012' : '#ffffff'
  return (
    <Surface visible onRequestClose={close} animationType="slide">
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' }}>
        <Button style={{ flex: 1 }} accessibilityLabel="关闭" onPress={close} />
        <ScrollView style={{ flexGrow: 0, maxHeight: '90%', backgroundColor: theme['c-content-background'], borderTopLeftRadius: 24, borderTopRightRadius: 24 }}
          contentContainerStyle={{ padding: 22, gap: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text size={18}>定时停止</Text>
            <Button onPress={close} hitSlop={12}><Text>关闭</Text></Button>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text size={34}>{minutes} 分钟</Text>
            <Text color={theme['c-font-label']} size={13}>{timeInfo.isPlayedStop ? '正在等待本曲结束' : timeInfo.active ? '剩余 ' + sleepLabel(timeInfo.time) : '预计 ' + clock + (finish ? ' 后播完本曲停止' : ' 停止')}</Text>
          </View>
          <Slider accessibilityLabel="定时分钟数" minimumValue={1} maximumValue={120} step={1}
            value={Math.min(minutes, 120)} onValueChange={setMinutes} minimumTrackTintColor={accent}
            maximumTrackTintColor={soft} thumbTintColor={accent} style={{ height: 40 }} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[15, 30, 45, 60].map(n => (
              <Button key={n} accessibilityRole="button" accessibilityState={{ selected: minutes === n }}
                style={{ flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: minutes === n ? accent : soft }}
                onPress={() => { setMinutes(n) }}>
                <Text color={minutes === n ? ink : accent}>{n} 分</Text>
              </Button>
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text>播完当前歌曲再停止</Text>
            <SwitchRoot accessibilityLabel="播完当前歌曲再停止" value={finish} trackColor={{ true: accent }}
              onValueChange={value => { updateSetting({ 'player.timeoutExitPlayed': value }) }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {timeInfo.active ? <Button style={{ padding: 14 }} onPress={() => { submit(false) }}><Text>取消定时</Text></Button> : null}
            <Button style={{ flex: 1, padding: 14, backgroundColor: accent, borderRadius: 14, alignItems: 'center' }} onPress={() => { submit(true) }}>
              <Text color={ink}>{timeInfo.active ? '更新定时' : '开始定时'}</Text>
            </Button>
          </View>
        </ScrollView>
      </View>
    </Surface>
  )
})
