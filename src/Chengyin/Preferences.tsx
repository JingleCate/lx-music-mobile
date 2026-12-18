import { clearCache, getCacheSize } from '@/plugins/player/utils'
import { SettingTitle } from './Controls'
import { FieldInput, Button } from './gluestack'
import { Toggle } from './ui'
import { Dialog } from './ui'
import { surfaceColor, radius } from './design'
import { ScrollView, BackHandler } from 'react-native'
import Debug from './Debug'
import Glyph from './Glyph'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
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
  const [cacheSize, setCacheSize]=useState('')
  useEffect(()=>{void getCacheSize().then(bytes=>setCacheSize((bytes/1048576).toFixed(1)+' MB')).catch(()=>{})},[])
  const quality=useSettingValue('player.playQuality')
  const playMode=useSettingValue('player.togglePlayMethod')
  const font=useSettingValue('playDetail.vertical.style.lrcFontSize')
  const align=useSettingValue('playDetail.style.align')
  const translation=useSettingValue('player.isShowLyricTranslation')
  const timeline=useSettingValue('playDetail.isShowLyricProgressSetting')
  type Choice = {text:string,style?:string,onPress?:()=>void}
  const [prompt, ask] = useState<{title:string,message:string,actions:Choice[]}>()
  const alert=(title:string,message:string,actions:Choice[]=[{text:'确定'}])=>ask({title,message,actions})
  const choices=<K extends keyof LX.AppSetting,>(key:K,title:string,values:[LX.AppSetting[K],string][])=>{
    alert(title,'',values.map(([value,text])=>({text,onPress:()=>updateSetting({[key]:value})})))
  }
  const qualityOptions:[LX.Quality,string][]=[['128k','标准'],['320k','高品质'],['flac','无损'],['flac24bit','高解析无损']]
  const modes:[LX.AppSetting['player.togglePlayMethod'],string][]=[['listLoop','列表循环'],['singleLoop','单曲循环'],['random','随机播放']]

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
  const logSearch = useSettingValue('search.isShowHistorySearch')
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
      alert('音源测试', ok && platforms.length ? '脚本初始化成功，已注册 ' + platforms.length + ' 个播放接口。实际出声请播放歌曲后查看播放诊断。' : '未注册有效播放接口，请查看播放诊断。')
    } catch { alert('音源测试', '初始化失败，请查看播放诊断') } finally { test(false) }
  }
  useEffect(() => {
    if (!panel) return
    const back = BackHandler.addEventListener('hardwareBackPress', () => { open(''); return true })
    return () => back.remove()
  }, [panel])
  const line = { ...row, justifyContent: 'space-between' as const, minHeight: 56, borderBottomWidth: 0.5, borderColor: theme['c-border-background'] }
  const card = { borderRadius: radius.card, backgroundColor: surfaceColor(theme.isDark), paddingHorizontal: 16, marginBottom: 22, marginTop: 9 }
  const option=(icon:string,title:string,value:string,press:()=>void)=><Button style={line} onPress={press}>
    <SettingTitle title={title} icon={icon}/>
    <View style={[row,{gap:5}]}><Label muted size={13}>{value}</Label><Glyph name="chevron-right" size={18} color={theme['c-font-label']}/></View>
  </Button>
  const fold = (title: string) => <Button accessibilityRole="button" style={({pressed}) => [line, { opacity: pressed ? 0.5 : 1 }] } onPress={() => open(title)}>
    <View style={[row, { gap: 10 }]}>
      <Glyph name={title === '关于澄音' ? 'information-circle-outline' : 'sync-outline'} color={theme['c-primary-font-active']} size={21} />
      <Label>{title}</Label>
    </View>
    <View style={[row, { gap: 6 }]}>
      <Label muted size={13}>{title === '关于澄音' ? version : enabled ? sync.status ? '已连接' : '未连接' : '同步已关闭'}</Label>
      <Glyph name="chevron-right" color={theme['c-font-label']} size={19} />
    </View>
  </Button>
  if (panel === '同步与备份' || panel === '关于澄音') return <>
    <View style={[row,{ marginBottom:18 }]}><Action icon="chevron-left" title="返回设置" press={() => open('')} /><Label bold size={21}>{panel}</Label></View>
    {panel === '关于澄音' && <View style={{alignItems:'center',gap:10,paddingVertical:26}}><Glyph name="music" size={38} color={theme['c-primary']} /><Label bold size={24}>澄音</Label><Label muted>{version}</Label></View>}
    <View style={card}>
      {panel === '同步与备份' && <>
        <View style={line}>
          <FieldInput editable={!enabled} autoCapitalize="none" value={host} onChangeText={setHost} placeholder="同步服务器地址" placeholderTextColor={theme['c-font-label']} style={input} />
          <Toggle label="设备同步" value={enabled} onChange={value => { void toggleSync(value) }} />
        </View>
        {enabled && <Label muted>{sync.status ? '已连接' : needsCode ? '请输入连接码' : '尚未连接'}</Label>}
        {enabled && needsCode && <View style={line}>
          <FieldInput style={input} value={code} onChangeText={setCode} secureTextEntry placeholder="连接码" placeholderTextColor={theme['c-font-label']} />
          <Button onPress={() => { void connectServer(host, code) }}><Label active>验证</Label></Button>
        </View>}
        <View style={line}>
          <Button onPress={() => pick('import')}><SettingTitle icon="download-outline" title="导入歌单"/></Button>
          <Button onPress={() => pick('export')}><SettingTitle icon="share-outline" title="导出歌单"/></Button>
        </View>
      </>}
      {panel === '同步与备份' && <View style={line}>
        <Button onPress={() => { void snapshot().then(() => toast('已备份到本机')).catch(() => toast('备份失败')) }}><SettingTitle icon="save-outline" title="立即备份"/></Button>
        <Button onPress={() => { void restoreSnapshot() }}><SettingTitle icon="refresh-cw" title="恢复备份"/></Button>
      </View>}
      {panel === '关于澄音' && <Button style={line} onPress={() => { void openUrl('https://github.com/JingleCate/lx-music-mobile#readme') }}><SettingTitle icon="book-open" title="开源许可与使用说明"/></Button>}
      {panel === '关于澄音' && <Button style={line} onPress={() => { void openUrl(releases) }}><Label muted>{version}</Label><SettingTitle icon="information-circle-outline" title="查看版本"/></Button>}
    </View>
    <ChoosePath ref={picker} onConfirm={path => {
      if (mode.current === 'source') handleImportLocalFile(path)
      else if (mode.current === 'import') handleImportList(path)
      else handleExportList(path)
    }} />
  </>
  return <>
    <View style={[row, { justifyContent: 'space-between' }]}>
      <Label size={26} bold>设置</Label>
    </View>
    <View style={[card, { marginTop: 18 }]}><Appearance /></View>
    <Label muted size={13} bold>播放与音源</Label>
    <View style={card}>
      <Button style={line} onPress={() => open('音源')}><SettingTitle title="自定义音源" icon="radio-outline"/><View style={{maxWidth:'60%'}}><Label muted>{sources.find(item => item.id === selected)?.name || '未启用'}  ›</Label></View></Button>
      {option('volume-2','默认音质',qualityOptions.find(v=>v[0]===quality)?.[1]??quality,()=>choices('player.playQuality','默认音质',qualityOptions))}
      {option('repeat','播放模式',modes.find(v=>v[0]===playMode)?.[1]??'顺序播放',()=>choices('player.togglePlayMethod','播放模式',modes))}
    </View>
    <Label muted size={13} bold>歌词与交互</Label>
    <View style={card}>
      {option('text-outline','歌词字号',String(font/10),()=>choices('playDetail.vertical.style.lrcFontSize','歌词字号',[[180,'小'],[210,'标准'],[240,'大'],[270,'特大']]))}
      {option('reorder-three-outline','对齐方式',align==='center'?'居中':align==='left'?'左对齐':'右对齐',()=>choices('playDetail.style.align','对齐方式',[['left','左对齐'],['center','居中'],['right','右对齐']]))}
      <View style={line}><SettingTitle title="显示翻译" icon="language-outline"/><Toggle label="显示翻译" value={translation} onChange={v=>updateSetting({'player.isShowLyricTranslation':v})}/></View>
      <View style={line}><SettingTitle title="歌词时间轴" icon="clock"/><Toggle label="歌词时间轴" value={timeline} onChange={v=>updateSetting({'playDetail.isShowLyricProgressSetting':v})}/></View>
    </View>
    <Dialog visible={panel === '音源'} dismiss={() => open('')}>
        <ScrollView keyboardShouldPersistTaps="handled">
      <View style={line}><Label>自定义音源</Label><View style={row}>
        <Action title="从文件导入" icon="folder-plus" press={() => pick('source')} />
        <Action title="从链接导入" icon="link" press={() => show(more === 'link' ? '' : 'link')} />
      </View></View>
      {more === 'link' && <View style={line}>
        <FieldInput style={input} placeholderTextColor={theme['c-font-label']} placeholder="音源链接" value={url} autoCapitalize="none" onChangeText={setUrl} />
        <Button disabled={busy} onPress={() => { void download() }}><Label active>{busy ? '下载中' : '导入'}</Label></Button>
      </View>}
      {!sources.length && <Button style={line} onPress={() => pick('source')}><Label active>导入本地音源文件</Label></Button>}
      {sources.map(item => {
        const active = selected === item.id
        const state = !active ? '点击启用' : status.status ? '已加载 · ' + Object.keys(global.lx.qualityList).length + ' 个平台 · ' + [...new Set(Object.values(global.lx.qualityList).flat())].join(' / ') : status.message === 'initing' ? '正在初始化' : status.message || '加载失败'
        return <View key={item.id} style={line}>
          <Button style={{ flex: 1, paddingVertical: 12, gap: 5 }} onPress={() => alert(item.name, active ? state + '\n重新加载此音源？' : '脚本可以访问网络，请确认来源可信。', [
            { text: '取消' }, { text: active ? '重新加载' : '启用', onPress: () => setApiSource(item.id) },
          ])}>
            <Label active={active}>{item.name} {item.version}</Label>
            <Label active={active && status.status} muted size={12}>{state}</Label>
          </Button>
          <Action icon="trash-2" title="移除音源" press={() => alert('移除音源？', item.name, [
            { text: '取消' }, { text: '移除', style: 'destructive', onPress: () => {
              if (active) setApiSource('')
              void removeUserApi([item.id]).catch(() => toast('移除失败'))
            } },
          ])} />
        </View>
      })}
        {sources.some(item => item.id === selected) && <Button style={line} disabled={testing || status.message === 'initing'} onPress={() => { void check() }}><Label active>{testing ? '测试中…' : status.message === 'initing' ? '正在加载…' : '测试当前音源'}</Label><Label muted size={12}>初始化与接口</Label></Button>}
        </ScrollView>
        <Button style={{paddingVertical:12,alignItems:'center'}} onPress={() => open('')}><Label active>完成</Label></Button>
    </Dialog>
    <ChoosePath ref={picker} onConfirm={path => {
      if (mode.current === 'source') handleImportLocalFile(path)
      else if (mode.current === 'import') handleImportList(path)
      else handleExportList(path)
    }} />
    <Dialog visible={!!prompt} dismiss={()=>ask(undefined)}>
      <Label bold size={19} lines={2}>{prompt?.title}</Label>
      {!!prompt?.message&&<View style={{paddingVertical:14}}><Label muted lines={0}>{prompt.message}</Label></View>}
      {prompt?.actions.map(a=><Button key={a.text} style={{minHeight:48,justifyContent:'center',alignItems:'center'}} onPress={()=>{ask(undefined);a.onPress?.()}}>
        <Label bold active={a.text!=='取消'}>{a.text}</Label>
      </Button>)}
    </Dialog>
    <Label muted size={13} bold>数据管理</Label>
    <View style={card}>
      <View style={line}><SettingTitle title="记录搜索历史" icon="search"/>
        <Toggle label="记录搜索历史" value={logSearch}
          onChange={value => updateSetting({ 'search.isShowHistorySearch': value })} />
      </View>
      <Button style={line} onPress={() => alert('清空最近播放？', '歌单不受影响', [{ text: '取消' }, { text: '清空', onPress: () => change(() => ({ recent: [] })) }])}><SettingTitle title="清空最近播放" icon="trash-2"/></Button>
      {option('server-outline','清理播放缓存',cacheSize,()=>alert('清理播放缓存？','保留歌单和本地歌曲。',[{text:'取消'},{text:'清理',onPress:()=>{void clearCache().then(()=>getCacheSize()).then(bytes=>setCacheSize((bytes/1048576).toFixed(1)+' MB')).catch(()=>toast('清理失败'))}}]))}
      {fold('同步与备份')}
    </View>
    <Label muted size={13} bold>其他</Label>
    <View style={card}>
      <Debug />
      {fold('关于澄音')}
    </View>
  </>
}
