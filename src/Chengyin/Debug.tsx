import { sessionStatus } from './lockLyrics'
import Glyph from './Glyph'
import { Button } from './gluestack'
import { Dialog, DialogButton } from './ui'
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
      let previous=performance.now(),longest=0,samples=0
      const tick=()=>{
        if(token!==sequence.current)return
        const now=performance.now()
        longest=Math.max(longest,now-previous)
        previous=now
        samples++
        frame=requestAnimationFrame(tick)
      }
      let frame=requestAnimationFrame(tick)
      await new Promise(resolve=>setTimeout(resolve,2400))
      cancelAnimationFrame(frame)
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
      })+(samples?'\nJS 帧采样 '+samples+' 次 · 最长间隔 '+Math.round(longest)+' ms':''))
    } catch { if (token === sequence.current) result('无法读取播放器状态或进度') }
  }
  const [details, expand]=useState(false)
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
        '流体云歌词  '+sessionStatus.message,
        '原生状态  ' + (state.status === 'fulfilled' ? names.get(state.value) ?? '未知' : '读取失败'),
        '缓冲位置  ' + (buffered.status === 'fulfilled' ? buffered.value.toFixed(1) + ' 秒' : '读取失败'),
        '播放器音量  ' + (gain.status === 'fulfilled' ? Math.round(gain.value * 100) + '%' : '读取失败'),
      ].join('\n'))
    })
  }
  const start = () => { expand(false); sequence.current++; result(''); refresh(); show(true) }
  return <>
    {compact ? <Action icon="activity" title="播放诊断" press={start} /> : <Button style={[row,{ minHeight: 56, justifyContent: 'space-between' }]} onPress={start}><SettingTitle title="播放诊断" icon="activity"/><Glyph name="chevron-right" size={18} color={t['c-font-label']}/></Button>}
    <Dialog title="播放诊断" icon="activity" visible={open} tall dismiss={() => { sequence.current++; show(false) }}>
          <ScrollView style={{flex:1}} contentContainerStyle={{gap:16}} showsVerticalScrollIndicator={false}>
            <View style={{padding:16,borderRadius:16,backgroundColor:t.isDark?'#ffffff0e':'#ffffff73',borderWidth:1,borderColor:t.isDark?'#ffffff1c':'#ffffffba',gap:8}}>
              <View style={[row,{justifyContent:'space-between'}]}>
                <Label bold active size={19}>{labels[phase]}</Label>
                <Label numeric size={13}>{p.nowPlayTimeStr} / {p.maxPlayTimeStr}</Label>
              </View>
              <View style={{height:5,backgroundColor:t.isDark?'#ffffff24':'#00000012',borderRadius:4,overflow:'hidden'}}>
                <View style={{height:5,width:(Math.min(1,Math.max(0,p.progress||0))*100+'%') as `${number}%`,backgroundColor:t['c-primary']}}/>
              </View>
              {!!probe && <Label lines={0} size={13}>{probe}</Label>}
            </View>
            <View style={[row,{justifyContent:'space-between'}]}>
              <SettingTitle icon="radio-outline" title="音源与播放器"/>
              <Action title="刷新诊断" icon="refresh-cw" size={18} press={refresh}/>
            </View>
            <View style={{paddingHorizontal:0,marginTop:-4}}>
              {['音源  '+(!source?'未启用':status.status?'已加载 '+source.version:'未就绪'),...native.split('\n'),'应用音量  '+Math.round(volume*100)+'%',...system.split('\n')].filter(Boolean).map((line,i)=>{
                const [key,value]=line.split('  ')
                return <View key={i} style={[row,{gap:8,paddingVertical:8}]}>
                  <Label muted size={13}>{key}</Label>
                  <Text style={{flex:1,textAlign:'right',color:t['c-font'],fontSize:14,lineHeight:22,fontWeight:"500",includeFontPadding:false,fontVariant:['tabular-nums']}}>{value}</Text>
                </View>
              })}
            </View>
            <Button accessibilityState={{expanded:details}} onPress={()=>expand(!details)} style={[row,{minHeight:44,justifyContent:'space-between'}]}>
              <SettingTitle icon="clock" title="最近事件"/><Label active size={13}>{details?'收起':'展开'}</Label>
            </Button>
            {details&&<Text selectable style={{color:t['c-font'],fontSize:12,lineHeight:21,padding:12,borderRadius:12,backgroundColor:t.isDark?'#00000029':'#ffffff73'}}>{log||'暂无记录'}</Text>}
          </ScrollView>
          <View style={[row,{gap:8,marginTop:16}]}>
            <DialogButton icon="copy" label="复制日志" press={()=>{Clipboard.setString(report);toast('已复制诊断信息')}}/>
            <DialogButton primary busy={probe==='检测中…'} label="开始检测" icon="activity" press={()=>{void measure()}}/>
          </View>
    </Dialog>
  </>
}
