import { Dialog, DialogButton } from '@/Chengyin/ui'
import { Button, SwitchRoot } from '@/Chengyin/gluestack'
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
    <Dialog title="定时停止" icon="clock" visible dismiss={close} scroll={false}>
        <ScrollView style={{flexShrink:1}} contentContainerStyle={{gap:14,paddingVertical:6}}>
          <View style={{ alignItems: 'center', backgroundColor:soft, paddingVertical:16, borderRadius:18, gap:6 }}>
            <Text size={34}>{minutes} 分钟</Text>
            <Text color={theme['c-font-label']} size={13}>{timeInfo.isPlayedStop ? '正在等待本曲结束' : timeInfo.active ? '剩余 ' + sleepLabel(timeInfo.time) : '预计 ' + clock + (finish ? ' 后播完本曲停止' : ' 停止')}</Text>
          </View>
          <Slider accessibilityLabel="定时分钟数" minimumValue={1} maximumValue={120} step={1}
            value={Math.min(minutes, 120)} onValueChange={setMinutes} minimumTrackTintColor={accent}
            maximumTrackTintColor={soft} thumbTintColor={accent} style={{ height: 40 }} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[15, 30, 45, 60].map(n => (
              <Button key={n} accessibilityRole="button" accessibilityState={{ selected: minutes === n }}
                style={({pressed})=>({flex:1,minHeight:44,borderRadius:14,alignItems:'center',justifyContent:'center',opacity:pressed?0.65:1,backgroundColor:minutes===n?accent:soft})}
                onPress={() => { setMinutes(n) }}>
                <Text color={minutes === n ? ink : accent}>{n} 分</Text>
              </Button>
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text>播完当前歌曲再停止</Text>
            <SwitchRoot accessibilityLabel="播完当前歌曲再停止" value={finish} thumbColor={finish?accent:theme['c-content-background']} trackColor={{ true: soft }}
              onValueChange={value => { updateSetting({ 'player.timeoutExitPlayed': value }) }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {timeInfo.active && <DialogButton label="取消定时" press={()=>submit(false)}/>}
            <DialogButton primary icon="clock" label={timeInfo.active?'更新定时':'开始定时'} press={()=>submit(true)}/>
          </View>
        </ScrollView>
    </Dialog>
  )
})
