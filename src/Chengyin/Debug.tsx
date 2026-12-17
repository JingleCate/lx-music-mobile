import { useState } from 'react'
import { Modal, View, Text, ScrollView, Pressable } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import { useSettingValue } from '@/store/setting/hook'
import { useStatus, useUserApiList } from '@/store/userApi'
import { useProgress, useIsPlay } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { Label, Action, row } from './Controls'
import { events } from './trace'
import { version } from './version'
import { toast } from '@/utils/tools'

export default function Debug({ compact = false }) {
  const [open, show] = useState(false)
  const t = useTheme()
  const id = useSettingValue('common.apiSource')
  const source = useUserApiList().find(s => s.id === id)
  const status = useStatus()
  const p = useProgress(open)
  const playing = useIsPlay()
  const volume = useSettingValue('player.volume')
  const [log, update] = useState('')
  const report = ['澄音 ' + version, '音源  ' + (!source ? '未启用' : status.status ? '已加载 ' + source.version : '未就绪'),
    '应用音量  ' + Math.round(volume * 100) + '%', (playing ? '播放中' : '未播放') + '  ' + p.nowPlayTimeStr + ' / ' + p.maxPlayTimeStr,
    '最近事件（最新在前）', log || '暂无记录'].join('\n')
  const refresh = () => update(events.join('\n'))
  const start = () => { refresh(); show(true) }
  return <>
    {compact ? <Action icon="activity" title="播放诊断" press={start} /> : <Pressable style={[row,{ minHeight: 54, justifyContent: 'space-between' }]} onPress={start}><Label>播放诊断</Label><Label active>查看日志</Label></Pressable>}
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => show(false)}>
      <View style={{ flex: 1, backgroundColor: '#0006' }}>
        <Pressable style={{ flex: 1 }} onPress={() => show(false)} />
        <View style={{ height: '72%', backgroundColor: t['c-content-background'], borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22 }}>
          <View style={[row,{ justifyContent: 'space-between' }]}><Label size={20} bold>播放诊断</Label><Action icon="x" title="关闭" press={() => show(false)} /></View>
          <ScrollView><Text selectable style={{ color: t['c-font'], lineHeight: 26 }}>{report}</Text></ScrollView>
          <View style={[row,{ justifyContent: 'space-between', paddingVertical: 16 }]}>
            <Pressable onPress={refresh}><Label>刷新日志</Label></Pressable>
            <Pressable onPress={() => { Clipboard.setString(report); toast('已复制诊断信息') }}><Label active bold>复制诊断信息</Label></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  </>
}
