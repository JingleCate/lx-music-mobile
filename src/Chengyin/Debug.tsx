import { Button } from './gluestack'
import { Dialog } from './ui'
import { usePlaying } from './usePlaying'
import { NativeModules } from 'react-native'
import { useSyncExternalStore } from 'react'
import { playback, labels } from '@/core/player/session'
import TrackPlayer, { State } from 'react-native-track-player'
import { getPosition } from '@/plugins/player/utils'
import player from '@/store/player/state'
import { diagnose } from '@/core/player/diagnosis'
import { requests } from '@/core/player/requests'
import { useRef, useState } from 'react'
import { View, Text, ScrollView } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import { useSettingValue } from '@/store/setting/hook'
import { useStatus, useUserApiList } from '@/store/userApi'
import { useProgress } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { SettingTitle, Label, Action, row } from './Controls'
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
  const playing = usePlaying()
  const volume = useSettingValue('player.volume')
  const [system, setSystem] = useState('')
  const [native, snapshot] = useState('')
  const [probe, result] = useState('')
  const sequence = useRef(0)
  const measure = async() => {
    const id = player.musicInfo.id
    if (!id) return result('请先选择歌曲')
    const token = ++sequence.current
    const current = requests.checkpoint()
    result('检测中…')
    try {
      const start = await getPosition()
      await new Promise(resolve => setTimeout(resolve, 2400))
      const [end, state, gain, info] = await Promise.all([
        getPosition(), TrackPlayer.getState(), TrackPlayer.getVolume().catch(() => undefined),
        NativeModules.ChengyinArtwork?.audioSnapshot?.().catch(() => undefined),
      ])
      if (token !== sequence.current) return
      refresh()
      result(diagnose({
        delta: end - start, changed: player.musicInfo.id !== id || !current(),
        volume, gain, system: info?.volume, playing: state === State.Playing,
        buffering: state === State.Buffering || state === State.Connecting,
        failed: playback.read() === 'error',
      }))
    } catch { if (token === sequence.current) result('无法读取播放器状态或进度') }
  }
  const [log, update] = useState('')
  const phase = useSyncExternalStore(playback.subscribe, playback.read)
  const report = ['澄音 ' + version, '播放阶段  ' + labels[phase], '音源  ' + (!source ? '未启用' : status.status ? '已加载 ' + source.version : '未就绪'),
    '应用音量  ' + Math.round(volume * 100) + '%', (playing ? '播放中' : '未播放') + '  ' + p.nowPlayTimeStr + ' / ' + p.maxPlayTimeStr,
    system, native, probe, '最近事件（最新在前）', log || '暂无记录'].join('\n')
  const refresh = () => {
    setSystem('')
    if (NativeModules.ChengyinArtwork?.audioSnapshot) {
      void NativeModules.ChengyinArtwork.audioSnapshot().then((info: { volume: number, max: number, outputs?: string }) => {
        setSystem('系统媒体音量  ' + info.volume + '/' + info.max + '\n可用输出  ' + (info.outputs || '未知'))
      }).catch(() => setSystem('系统媒体音量读取失败'))
    }
    update(events.join('\n'))
    if (!global.lx.playerStatus.isInitialized) {
      snapshot(global.lx.playerStatus.isIniting ? '播放器初始化中' : '播放器未就绪')
      return
    }
    snapshot('正在读取播放器状态')
    void Promise.allSettled([TrackPlayer.getState(), TrackPlayer.getBufferedPosition(), TrackPlayer.getVolume()] as const).then(([state, buffered, gain]) => {
      const names = new Map([
        [State.Playing, '播放中'], [State.Buffering, '缓冲中'], [State.Paused, '暂停'],
        [State.Connecting, '连接中'], [State.Ready, '就绪'], [State.Stopped, '停止'], [State.None, '空闲'],
      ])
      snapshot([
        '原生状态  ' + (state.status === 'fulfilled' ? names.get(state.value) ?? '未知' : '读取失败'),
        '缓冲位置  ' + (buffered.status === 'fulfilled' ? buffered.value.toFixed(1) + ' 秒' : '读取失败'),
        '播放器音量  ' + (gain.status === 'fulfilled' ? Math.round(gain.value * 100) + '%' : '读取失败'),
      ].join('\n'))
    })
  }
  const start = () => { sequence.current++; result(''); refresh(); show(true) }
  return <>
    {compact ? <Action icon="activity" title="播放诊断" press={start} /> : <Button style={[row,{ minHeight: 54, justifyContent: 'space-between' }]} onPress={start}><SettingTitle title="播放诊断" icon="activity"/><Label active>查看日志</Label></Button>}
    <Dialog visible={open} tall dismiss={() => { sequence.current++; show(false) }}>
        <View style={[row,{ justifyContent: 'space-between' }]}><Label size={20} bold>播放诊断</Label><Action icon="x" title="关闭" press={() => { sequence.current++; show(false) }} /></View>
          <ScrollView><Text selectable style={{ color: t['c-font'], lineHeight: 26 }}>{report}</Text></ScrollView>
          <View style={[row,{ justifyContent: 'space-between', paddingVertical: 16 }]}>
            <Button disabled={probe === '检测中…'} onPress={() => { void measure() }}><Label active size={13}>检测进度</Label></Button>
            <Button onPress={refresh}><Label size={13}>刷新</Label></Button>
            <Button onPress={() => { Clipboard.setString(report); toast('已复制诊断信息') }}><Label active bold size={13}>复制日志</Label></Button>
          </View>
    </Dialog>
  </>
}
