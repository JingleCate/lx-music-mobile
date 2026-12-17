import { Modal, ScrollView, BackHandler } from 'react-native'
import Debug from './Debug'
import Glyph from './Glyph'
import { useEffect, useRef, useState } from 'react'
import { Alert, TextInput, Pressable, Switch, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useStatus, useUserApiList } from '@/store/userApi'
import { setApiSource } from '@/core/apiSource'
import { removeUserApi } from '@/core/userApi'
import ChoosePath, { type ChoosePathType } from '@/components/common/ChoosePath'
import { USER_API_SOURCE_FILE_EXT_RXP, LXM_FILE_EXT_RXP } from '@/config/constant'
import { handleImportLocalFile, handleImportScript } from './sourceImport'
import { connectServer, disconnectServer } from '@/plugins/sync'
import { SYNC_CODE } from '@/plugins/sync/constants'
import { useStatus as useSyncStatus } from '@/store/sync/hook'
import { getSyncHost, setSyncHost } from '@/utils/data'
import { updateSetting } from '@/core/common'
import { snapshot, restoreSnapshot, handleImportList, handleExportList } from './backupActions'
import { toast, openUrl } from '@/utils/tools'
import { Label, row, Action } from './Controls'
import { version, releases } from './version'
import Appearance from './Appearance'
import { change } from './library'

export default function Preferences() {
  const theme = useTheme()
  const picker = useRef<ChoosePathType>(null)
  const mode = useRef<'source' | 'import' | 'export'>('source')
  const pick = (type: typeof mode.current) => {
    mode.current = type
    picker.current?.show(type === 'export' ? { title: '选择导出目录', dirOnly: true } : {
      title: type === 'source' ? '导入音源' : '导入歌单', dirOnly: false,
      filter: type === 'source' ? USER_API_SOURCE_FILE_EXT_RXP : LXM_FILE_EXT_RXP,
    })
  }
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [host, setHost] = useState('')
  const [code, setCode] = useState('')
  const sync = useSyncStatus()
  const enabled = useSettingValue('sync.enable')
  const needsCode = sync.message === SYNC_CODE.authFailed || sync.message === SYNC_CODE.missingAuthCode
  useEffect(() => { void getSyncHost().then(value => setHost(old => old || value)) }, [])
  const toggleSync = async(value: boolean) => {
    if (value && !host.trim()) return toast('请先输入同步服务器地址')
    try {
      if (value) await setSyncHost(host.trim())
      updateSetting({ 'sync.enable': value })
      await (value ? connectServer(host.trim()) : disconnectServer())
    } catch {
      updateSetting({ 'sync.enable': false })
      toast('无法连接同步服务器')
    }
  }
  const input = { minHeight: 48, flex: 1, color: theme['c-font'] }
  const download = async() => {
    if (!/^https?:\/\//i.test(url.trim())) return toast('请输入有效链接')
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000)
    setBusy(true)
    try {
      const response = await fetch(url.trim(), { signal: controller.signal })
      if (!response.ok) throw new Error()
      await handleImportScript(await response.text())
    } catch { toast('音源下载失败') } finally { clearTimeout(timer); setBusy(false) }
  }
  const sources = useUserApiList()
  const selected = useSettingValue('common.apiSource')
  const status = useStatus()
  const [panel, open] = useState('')
  const [more, show] = useState('')
  const [testing, test] = useState(false)
  const check = async() => {
    if (testing || status.message === 'initing') return
    test(true)
    try {
      setApiSource(selected)
      const init = global.lx.apiInitPromise[0]
      const ok = await init
      if (init !== global.lx.apiInitPromise[0]) return
      const platforms = Object.entries(global.lx.qualityList).filter(([key, q]) => q?.length && typeof Reflect.get(global.lx.apis[key as LX.Source] ?? {}, 'getMusicUrl') === 'function')
      Alert.alert('音源测试', ok && platforms.length ? '脚本初始化成功，已注册 ' + platforms.length + ' 个播放接口。实际出声请播放歌曲后查看播放诊断。' : '未注册有效播放接口，请查看播放诊断。')
    } catch { Alert.alert('音源测试', '初始化失败，请查看播放诊断') } finally { test(false) }
  }
  useEffect(() => {
    if (!panel) return
    const back = BackHandler.addEventListener('hardwareBackPress', () => { open(''); return true })
    return () => back.remove()
  }, [panel])
  const line = { ...row, justifyContent: 'space-between' as const, minHeight: 52, borderBottomWidth: 0.5, borderColor: theme['c-border-background'] }
  const card = { borderRadius: 20, backgroundColor: theme.isDark ? '#18181b' : '#fff', paddingHorizontal: 16, marginBottom: 22, marginTop: 9 }
  const fold = (title: string) => <Pressable style={({pressed}) => [line, { opacity: pressed ? 0.5 : 1 }] } onPress={() => open(title)}>
    <Label>{title}</Label><Glyph name="chevron-right" color={theme['c-font-label']} size={19} />
  </Pressable>
  if (panel === '同步与备份' || panel === '关于澄音') return <>
    <View style={[row,{ marginBottom:18 }]}><Action icon="chevron-left" title="返回设置" press={() => open('')} /><Label bold size={21}>{panel}</Label></View>
    {panel === '关于澄音' && <View style={{alignItems:'center',gap:10,paddingVertical:26}}><Glyph name="music" size={38} color={theme['c-primary']} /><Label bold size={24}>澄音</Label><Label muted>{version}</Label></View>}
    <View style={card}>
      {panel === '同步与备份' && <>
        <View style={line}>
          <TextInput editable={!enabled} autoCapitalize="none" value={host} onChangeText={setHost} placeholder="同步服务器地址" placeholderTextColor={theme['c-font-label']} style={input} />
          <Switch accessibilityLabel="设备同步" value={enabled} onValueChange={value => { void toggleSync(value) }} trackColor={{ true: theme['c-primary'] }} />
        </View>
        {enabled && <Label muted>{sync.status ? '已连接' : needsCode ? '请输入连接码' : '尚未连接'}</Label>}
        {enabled && needsCode && <View style={line}>
          <TextInput style={input} value={code} onChangeText={setCode} secureTextEntry placeholder="连接码" placeholderTextColor={theme['c-font-label']} />
          <Pressable onPress={() => { void connectServer(host, code) }}><Label active>验证</Label></Pressable>
        </View>}
        <View style={line}>
          <Pressable onPress={() => pick('import')}><Label active>导入歌单</Label></Pressable>
          <Pressable onPress={() => pick('export')}><Label active>导出歌单</Label></Pressable>
        </View>
      </>}
      {panel === '同步与备份' && <View style={line}>
        <Pressable onPress={() => { void snapshot().then(() => toast('已备份到本机')).catch(() => toast('备份失败')) }}><Label active>立即备份</Label></Pressable>
        <Pressable onPress={() => { void restoreSnapshot() }}><Label active>恢复备份</Label></Pressable>
      </View>}
      {panel === '关于澄音' && <Pressable style={line} onPress={() => { void openUrl('https://github.com/JingleCate/lx-music-mobile#readme') }}><Label>开源许可与使用说明</Label></Pressable>}
      {panel === '关于澄音' && <Pressable style={line} onPress={() => { void openUrl(releases) }}><Label muted>{version}</Label><Label active>查看版本</Label></Pressable>}
    </View>
    <ChoosePath ref={picker} onConfirm={path => {
      if (mode.current === 'source') handleImportLocalFile(path)
      else if (mode.current === 'import') handleImportList(path)
      else handleExportList(path)
    }} />
  </>
  return <>
    <View style={[row, { justifyContent: 'space-between' }]}>
      <Label size={24} bold>设置</Label>
      <Pressable onPress={() => { void openUrl(releases) }} style={{ paddingVertical: 10 }}><Label muted size={12}>{version}</Label></Pressable>
    </View>
    <View style={[card, { marginTop: 18 }]}><Appearance /></View>
    <Label muted size={13} bold>播放与音源</Label>
    <View style={card}>
      <Pressable style={line} onPress={() => open('音源')}><Label>自定义音源</Label><View style={{maxWidth:'60%'}}><Label muted>{sources.find(item => item.id === selected)?.name || '未启用'}  ›</Label></View></Pressable>
      <Debug />
    </View>
    <Modal transparent visible={panel === '音源'} animationType="fade" onRequestClose={() => open('')}>
      <View style={{flex:1,backgroundColor:'#0007',justifyContent:'center',alignItems:'center'}}>
        <Pressable style={{position:'absolute',top:0,bottom:0,left:0,right:0}} onPress={() => open('')} />
        <View style={[card,{width:'90%',maxHeight:'78%',paddingVertical:12}]}>
        <ScrollView keyboardShouldPersistTaps="handled">
      <View style={line}><Label>自定义音源</Label><View style={row}>
        <Action title="从文件导入" icon="folder-plus" press={() => pick('source')} />
        <Action title="从链接导入" icon="link" press={() => show(more === 'link' ? '' : 'link')} />
      </View></View>
      {more === 'link' && <View style={line}>
        <TextInput style={input} placeholderTextColor={theme['c-font-label']} placeholder="音源链接" value={url} autoCapitalize="none" onChangeText={setUrl} />
        <Pressable disabled={busy} onPress={() => { void download() }}><Label active>{busy ? '下载中' : '导入'}</Label></Pressable>
      </View>}
      {!sources.length && <Pressable style={line} onPress={() => pick('source')}><Label active>导入本地音源文件</Label></Pressable>}
      {sources.map(item => {
        const active = selected === item.id
        const state = !active ? '点击启用' : status.status ? '已加载 · ' + Object.keys(global.lx.qualityList).length + ' 个平台 · ' + [...new Set(Object.values(global.lx.qualityList).flat())].join(' / ') : status.message === 'initing' ? '正在初始化' : status.message || '加载失败'
        return <View key={item.id} style={line}>
          <Pressable style={{ flex: 1, paddingVertical: 12, gap: 5 }} onPress={() => Alert.alert(item.name, active ? state + '\n重新加载此音源？' : '脚本可以访问网络，请确认来源可信。', [
            { text: '取消' }, { text: active ? '重新加载' : '启用', onPress: () => setApiSource(item.id) },
          ])}>
            <Label active={active}>{item.name} {item.version}</Label>
            <Label active={active && status.status} muted size={12}>{state}</Label>
          </Pressable>
          <Action icon="trash-2" title="移除音源" press={() => Alert.alert('移除音源？', item.name, [
            { text: '取消' }, { text: '移除', style: 'destructive', onPress: () => {
              if (active) setApiSource('')
              void removeUserApi([item.id]).catch(() => toast('移除失败'))
            } },
          ])} />
        </View>
      })}
        {sources.some(item => item.id === selected) && <Pressable style={line} disabled={testing || status.message === 'initing'} onPress={() => { void check() }}><Label active>{testing ? '测试中…' : status.message === 'initing' ? '正在加载…' : '测试当前音源'}</Label><Label muted size={12}>初始化与接口</Label></Pressable>}
        </ScrollView>
        <Pressable style={{paddingVertical:12,alignItems:'center'}} onPress={() => open('')}><Label active>完成</Label></Pressable>
        </View>
      </View>
    </Modal>
    <ChoosePath ref={picker} onConfirm={path => {
      if (mode.current === 'source') handleImportLocalFile(path)
      else if (mode.current === 'import') handleImportList(path)
      else handleExportList(path)
    }} />
    <Label muted size={13} bold>数据管理</Label>
    <View style={card}>
      <Pressable style={line} onPress={() => Alert.alert('清空最近播放？', '歌单不受影响', [{ text: '取消' }, { text: '清空', onPress: () => change(() => ({ recent: [] })) }])}><Label>清空最近播放</Label></Pressable>
      {fold('同步与备份')}
      {fold('关于澄音')}
    </View>
  </>
}
