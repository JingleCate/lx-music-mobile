import { getPosition } from '@/plugins/player/utils'
import player from '@/store/player/state'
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
  const [probe, result] = useState('')
  const measure = async() => {
    const id = player.musicInfo.id
    if (!id) return result('请先选择歌曲')
    result('检测中…')
    try {
      const start = await getPosition()
      await new Promise(resolve => setTimeout(resolve, 2400))
      const delta = (await getPosition()) - start
      result(player.musicInfo.id !== id ? '检测期间发生切歌，请重试' : delta > 0.1 ? '播放器进度推进 ' + delta.toFixed(1) + ' 秒' : player.isPlay ? '播放进度停滞' : '播放器未在播放')
    } catch { result('无法读取播放器进度') }
  }
  const [log, update] = useState('')
  const report = ['澄音 ' + version, '音源  ' + (!source ? '未启用' : status.status ? '已加载 ' + source.version : '未就绪'),
    '应用音量  ' + Math.round(volume * 100) + '%', (playing ? '播放中' : '未播放') + '  ' + p.nowPlayTimeStr + ' / ' + p.maxPlayTimeStr,
    probe, '最近事件（最新在前）', log || '暂无记录'].join('\n')
  const refresh = () => update(events.join('\n'))
  const start = () => { result(''); refresh(); show(true) }
  return <>
    {compact ? <Action icon="activity" title="播放诊断" press={start} /> : <Pressable style={[row,{ minHeight: 54, justifyContent: 'space-between' }]} onPress={start}><Label>播放诊断</Label><Label active>查看日志</Label></Pressable>}
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => show(false)}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0007' }}>
        <Pressable style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} onPress={() => show(false)} />
        <View style={{ height: '68%', width: '88%', maxWidth: 460, borderRadius: 24, backgroundColor: t['c-content-background'], borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22 }}>
          <View style={[row,{ justifyContent: 'space-between' }]}><Label size={20} bold>播放诊断</Label><Action icon="x" title="关闭" press={() => show(false)} /></View>
          <ScrollView><Text selectable style={{ color: t['c-font'], lineHeight: 26 }}>{report}</Text></ScrollView>
          <View style={[row,{ justifyContent: 'space-between', paddingVertical: 16 }]}>
            <Pressable disabled={probe === '检测中…'} onPress={() => { void measure() }}><Label active size={13}>检测进度</Label></Pressable>
            <Pressable onPress={refresh}><Label size={13}>刷新</Label></Pressable>
            <Pressable onPress={() => { Clipboard.setString(report); toast('已复制诊断信息') }}><Label active bold size={13}>复制日志</Label></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  </>
}
