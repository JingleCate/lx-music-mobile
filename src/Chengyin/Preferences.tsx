import { Page } from './Entrance'
import { Pulse } from './Motion'
import About from './About'
import { clearCache, getCacheSize } from '@/plugins/player/utils'
import { SettingTitle } from './Controls'
import { FieldInput, Button } from './gluestack'
import { SettingRows, Toggle } from './ui'
import { Dialog, ChoiceRow, DialogButton } from './ui'
import { panel as panelStyle, textSize, neutral } from './design'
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
import { snapshotInfo, snapshot, restoreSnapshot, handleImportList, handleExportList } from './backupActions'
import { toast } from '@/utils/tools'
import { Label, row, Action } from './Controls'
import { version } from './version'
import Appearance from './Appearance'
import { change, platforms, useLibraryValue } from './library'

export default function Preferences({scrollTop}:{scrollTop:()=>void}) {
  const theme = useTheme()
  const [cacheSize, setCacheSize]=useState('')
  useEffect(()=>{void getCacheSize().then(bytes=>setCacheSize((bytes/1048576).toFixed(1)+' MB')).catch(()=>{})},[])
  const quality=useSettingValue('player.playQuality')
  const playMode=useSettingValue('player.togglePlayMethod')
  const font=useSettingValue('playDetail.vertical.style.lrcFontSize')
  const align=useSettingValue('playDetail.style.align')
  const translation=useSettingValue('player.isShowLyricTranslation')
  const timeline=useSettingValue('playDetail.isShowLyricProgressSetting')
  type Choice = {selected?:boolean,text:string,style?:string,onPress?:()=>void}
  const [prompt, ask] = useState<{title:string,message:string,actions:Choice[]}>()
  const alert=(title:string,message:string,actions:Choice[]=[{text:'确定'}])=>ask({title,message,actions})
  const choices=<K extends keyof LX.AppSetting,>(key:K,title:string,values:[LX.AppSetting[K],string][])=>{
    const current = {'player.playQuality':quality,'player.togglePlayMethod':playMode,'playDetail.vertical.style.lrcFontSize':font,'playDetail.style.align':align}
    alert(title,'',values.map(([value,text])=>({text,selected:Reflect.get(current,key)===value,onPress:()=>updateSetting({[key]:value})})))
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
    if(connecting) return
    if (value && !host.trim()) return toast('请先输入同步服务器地址')
    try {
      connectingNow(true)
      if (value) await setSyncHost(host.trim())
      updateSetting({ 'sync.enable': value })
      await (value ? connectServer(host.trim()) : disconnectServer())
    } catch {
      updateSetting({ 'sync.enable': false })
      toast('无法连接同步服务器')
    } finally {connectingNow(false)}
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
      setUrl('');show('')
    } catch { toast('音源下载失败') } finally { clearTimeout(timer); setBusy(false) }
  }
  const sources = useUserApiList()
  const platform = useLibraryValue('platform')
  const [picking,pickPlatform] = useState(false)
  const logSearch = useSettingValue('search.isShowHistorySearch')
  const selected = useSettingValue('common.apiSource')
  const status = useStatus()
  const [panel, open] = useState('')
  const nested=panel==='同步与备份'||panel==='关于澄音'
  useEffect(()=>{scrollTop()},[nested])
  const [backup, summary]=useState<Awaited<ReturnType<typeof snapshotInfo>>>()
  const [backupBusy, locking]=useState(false)
  const [backupError, failed]=useState(false)
  const [connecting, connectingNow]=useState(false)
  const refreshBackup=async()=>{
    try {summary(await snapshotInfo());failed(false)}catch{failed(true)}
  }
  useEffect(()=>{if(panel==='同步与备份') void refreshBackup()},[panel])
  const perform=async(action:()=>Promise<unknown>)=>{
    if(backupBusy)return
    locking(true)
    try{await action()}catch{toast('操作失败，请检查存储空间')}
    finally{await refreshBackup();locking(false)}
  }
  const [more, show] = useState('')
  useEffect(()=>{if(panel!=='音源'){show('');setUrl('')}},[panel])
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
  const line = { ...row, justifyContent: 'space-between' as const, minHeight: 56 }
  const card = { ...panelStyle(theme.isDark), paddingHorizontal: 16, marginBottom: 24, marginTop: 10 }
  const option=(icon:string,title:string,value:string,press:()=>void)=><Button style={({pressed})=>[line,{opacity:pressed?0.58:1}]} onPress={press}>
    {({pressed})=><><Pulse pressed={pressed} depth={0.96}><SettingTitle title={title} icon={icon}/></Pulse>
    <View style={[row,{gap:5,maxWidth:'50%'}]}><View style={{flexShrink:1}}><Label muted size={13}>{value}</Label></View><Glyph name="chevron-right" size={18} color={theme['c-font-label']}/></View></>}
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
  if (nested) return <Page depth={1} inline>
    <View style={[row,{ marginBottom:18 }]}><Action icon="chevron-left" title="返回设置" press={() => open('')} /><Label bold size={21}>{panel}</Label></View>
    {panel === '关于澄音' ? <About/> : <>
      <View style={[card,{paddingVertical:18,gap:14}]}>
        <View style={[row,{gap:12}]}>
          <View style={{padding:12,borderRadius:16,backgroundColor:theme['c-primary-alpha-800']}}>
            <Glyph name="sync-outline" size={26} color={theme['c-primary-font-active']}/>
          </View>
          <View style={{flex:1,gap:4}}>
            <Label bold size={17}>设备同步</Label>
            <Label muted size={13} active={enabled&&sync.status}>{connecting?'正在切换':!enabled?'同步已关闭':sync.status?'已连接':needsCode?'需要连接码':sync.message===SYNC_CODE.connecting?'连接中…':'未连接'}</Label>
          </View>
          <Toggle label="设备同步" value={enabled} onChange={value=>{void toggleSync(value)}}/>
        </View>
        <View style={[row,{height:50,paddingHorizontal:12,gap:8,borderRadius:14,backgroundColor:theme['c-content-background']}]}>
          <Glyph name="server-outline" size={20} color={theme['c-font-label']}/>
          <FieldInput editable={!enabled&&!connecting} autoCapitalize="none" autoCorrect={false} value={host} onChangeText={setHost} placeholder="同步服务器地址" placeholderTextColor={theme['c-font-label']} style={input}/>
        </View>
        {enabled && needsCode && <View style={[row,{gap:8,height:52}]}>
          <FieldInput style={input} value={code} onChangeText={setCode} secureTextEntry placeholder="连接码" placeholderTextColor={theme['c-font-label']}/>
          <DialogButton primary label="验证" disabled={!code.trim()||connecting} press={()=>{
            connectingNow(true)
            void connectServer(host.trim(),code).then(()=>setCode('')).catch(()=>toast('连接失败，请检查连接码')).finally(()=>connectingNow(false))
          }}/>
        </View>}
        {enabled&&!sync.status&&!needsCode&&sync.message!==SYNC_CODE.connecting&&<View style={row}><DialogButton icon="refresh-cw" label="重新连接" busy={connecting} press={()=>{void toggleSync(true)}}/></View>}
        <Label muted size={12} lines={0}>{enabled?'关闭同步后可修改服务器地址。':'填写你的同步服务器地址后，开启设备同步。'}</Label>
      </View>
      <Label muted bold size={13}>本机备份</Label>
      <View style={[card,{paddingVertical:18,gap:14}]}>
        <SettingTitle icon="save-outline" title={backupError?'读取备份失败':backup?'最近一次备份':backup===null?'暂无本机备份':'正在读取备份…'}/>
        {backup&&!backupError&&<View style={{backgroundColor:theme['c-primary-alpha-800'],borderRadius:16,padding:14,gap:6}}>
          <Label bold size={19}>{backup.count} 个歌单 · {backup.tracks} 首</Label>
          <Label size={13} muted>{new Date(backup.saved).toLocaleString()}</Label>
        </View>}
        <View style={[row,{gap:8}]}>
          <DialogButton primary busy={backupBusy} icon="save-outline" label="立即备份" press={()=>{void perform(async()=>{await snapshot();toast('已备份到本机')})}}/>
          <DialogButton disabled={!backup||backupBusy||backupError} icon="refresh-cw" label="恢复备份" press={()=>{void perform(restoreSnapshot)}}/>
        </View>
        <Label muted size={12} lines={0}>备份包含歌单和歌曲信息，不含音频文件。卸载应用前请先导出歌单。</Label>
      </View>
      <Label muted bold size={13}>歌单文件</Label>
      <View style={card}><SettingRows>
        {option('download-outline','导入歌单','选择文件',()=>{if(!backupBusy)pick('import')})}
        {option('share-outline','导出歌单','选择目录',()=>{if(!backupBusy)pick('export')})}
      </SettingRows></View>
    </>}
    <ChoosePath ref={picker} onConfirm={path => {
      if (mode.current === 'source') handleImportLocalFile(path)
      else if (mode.current === 'import') void perform(async()=>{await handleImportList(path)})
      else void perform(async()=>{await handleExportList(path)})
    }} />
  </Page>
  return <Page depth={0} inline>
    <View style={[row, { justifyContent: 'space-between' }]}>
      <Label size={textSize.title} bold>设置</Label>
    </View>
    <View style={[card, { marginTop: 18 }]}><Appearance /></View>
    <Label muted size={13} bold>播放与音源</Label>
    <View style={card}><SettingRows>
      {option('platform','音乐平台',platforms.find(([id])=>id===platform)?.[1]??'',()=>pickPlatform(true))}
      {option('radio-outline','自定义音源',sources.find(item=>item.id===selected)?.name||'未启用',()=>open('音源'))}
      {option('quality','默认音质',qualityOptions.find(v=>v[0]===quality)?.[1]??quality,()=>choices('player.playQuality','默认音质',qualityOptions))}
      {option('repeat','播放模式',modes.find(v=>v[0]===playMode)?.[1]??'顺序播放',()=>choices('player.togglePlayMethod','播放模式',modes))}
    </SettingRows></View>
    <Label muted size={13} bold>歌词与交互</Label>
    <View style={card}><SettingRows>
      {option('font-size','歌词字号',String(font/10),()=>choices('playDetail.vertical.style.lrcFontSize','歌词字号',[[180,'小'],[210,'标准'],[240,'大'],[270,'特大']]))}
      {option('align','对齐方式',align==='center'?'居中':align==='left'?'左对齐':'右对齐',()=>choices('playDetail.style.align','对齐方式',[['left','左对齐'],['center','居中'],['right','右对齐']]))}
      <View style={line}><SettingTitle title="显示翻译" icon="language-outline"/><Toggle label="显示翻译" value={translation} onChange={v=>updateSetting({'player.isShowLyricTranslation':v})}/></View>
      <View style={line}><SettingTitle title="歌词时间轴" icon="captions"/><Toggle label="歌词时间轴" value={timeline} onChange={v=>updateSetting({'playDetail.isShowLyricProgressSetting':v})}/></View>
    </SettingRows></View>
    <Dialog icon="radio-outline" title="自定义音源" scroll={false} visible={panel === '音源'} dismiss={() => open('')}>
        <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled">
      <View style={[row,{gap:8,marginBottom:10}]}>
        <DialogButton label="文件导入" icon="folder-plus" press={()=>pick('source')}/>
        <DialogButton label="链接导入" primary={more==='link'} icon="link" press={()=>show(more==='link'?'':'link')}/>
      </View>
      {more === 'link' && <View style={[row,{gap:8,backgroundColor:neutral(theme.isDark),paddingHorizontal:12,borderRadius:14,marginBottom:14}]}>
        <FieldInput autoFocus keyboardType="url" autoCorrect={false} style={input} placeholderTextColor={theme['c-font-label']} placeholder="音源链接" value={url} autoCapitalize="none" onChangeText={setUrl} />
        <Button disabled={busy||!url.trim()} style={{minHeight:44,justifyContent:"center",opacity:url.trim()?1:0.45}} onPress={() => { void download() }}><Label active>{busy ? '下载中' : '导入'}</Label></Button>
      </View>}
      <View style={{marginTop:10,marginBottom:8}}><Label muted size={13}>{sources.length?'已导入':'尚未导入音源'}</Label></View>
      {sources.map(item => {
        const active = selected === item.id
        const state = !active ? '点击启用' : status.status ? '已加载 · ' + Object.keys(global.lx.qualityList).length + ' 个平台 · ' + [...new Set(Object.values(global.lx.qualityList).flat())].join(' / ') : status.message === 'initing' ? '正在初始化' : status.message || '加载失败'
        return <View key={item.id} style={[row,{paddingLeft:12,gap:9,borderRadius:14,marginBottom:6,backgroundColor:active?theme['c-primary-alpha-800']:neutral(theme.isDark)}]}>
          <Glyph name={active?'check':'radio-outline'} size={18} color={theme[active?'c-primary-font-active':'c-font-label']}/>
          <Button style={{ flex: 1, paddingVertical: 12, gap: 5 }} onPress={() => alert(item.name, active ? state + '\n重新加载此音源？' : '脚本可以访问网络，请确认来源可信。', [
            { text: '取消' }, { text: active ? '重新加载' : '启用', onPress: () => setApiSource(item.id) },
          ])}>
            <Label bold active={active}>{item.name}  {item.version}</Label>
            <Label lines={0} muted size={12}>{state}</Label>
          </Button>
          <Action icon="trash-2" title="移除音源" press={() => alert('移除音源？', item.name, [
            { text: '取消' }, { text: '移除', style: 'destructive', onPress: () => {
              if (active) setApiSource('')
              void removeUserApi([item.id]).catch(() => toast('移除失败'))
            } },
          ])} />
        </View>
      })}
        {sources.some(item => item.id === selected) && <Button style={line} disabled={testing || status.message === 'initing'} onPress={() => { void check() }}><Label active>{testing ? '测试中…' : status.message === 'initing' ? '正在加载…' : '测试当前音源'}</Label><Glyph name="activity" size={19} color={theme['c-primary-font-active']}/></Button>}
        </ScrollView>
        <View style={[row,{marginTop:14}]}><DialogButton primary label="完成" press={()=>open('')}/></View>
    </Dialog>
    <ChoosePath ref={picker} onConfirm={path => {
      if (mode.current === 'source') handleImportLocalFile(path)
      else if (mode.current === 'import') void perform(async()=>{await handleImportList(path)})
      else void perform(async()=>{await handleExportList(path)})
    }} />
    <Dialog visible={!!prompt} dismiss={()=>ask(undefined)} title={prompt?.title}
      danger={prompt?.actions.some(a=>a.style==='destructive'||a.text==='清空'||a.text==='清理')}
      icon={prompt?.actions[0].selected!==undefined?'sliders':prompt?.title==='音源测试'?'activity':'warning'}>
      {!!prompt?.message && <Label muted lines={0}>{prompt.message}</Label>}
      {prompt?.actions[0].selected!==undefined ?
        <View style={{gap:7}}>{prompt.actions.map(a=><ChoiceRow key={a.text} label={a.text} selected={!!a.selected} press={()=>{ask(undefined);a.onPress?.()}}/>)}</View>
        : <View style={[row,{gap:10}]}>{prompt?.actions.map(a=><DialogButton key={a.text} label={a.text} primary={a.text!=='取消'}
          danger={a.style==='destructive'||a.text==='清空'||a.text==='清理'} press={()=>{ask(undefined);a.onPress?.()}}/>)}</View>}
    </Dialog>
    <Label muted size={13} bold>数据管理</Label>
    <Dialog title="音乐平台" icon="music" visible={picking} dismiss={()=>pickPlatform(false)}>
      <View style={{gap:6}}>{platforms.map(([id,title])=><ChoiceRow key={id} label={title} selected={platform===id} press={()=>{change(()=>({platform:id}));pickPlatform(false)}}/>)}</View>
    </Dialog>
    <View style={card}><SettingRows>
      <View style={line}><SettingTitle title="记录搜索历史" icon="history"/>
        <Toggle label="记录搜索历史" value={logSearch}
          onChange={value => updateSetting({ 'search.isShowHistorySearch': value })} />
      </View>
      <Button style={line} onPress={() => alert('清空最近播放？', '歌单不受影响', [{ text: '取消' }, { text: '清空', onPress: () => change(() => ({ recent: [] })) }])}><SettingTitle title="清空最近播放" icon="trash-2"/></Button>
      {option('storage','清理播放缓存',cacheSize,()=>alert('清理播放缓存？','保留歌单和本地歌曲。',[{text:'取消'},{text:'清理',onPress:()=>{void clearCache().then(()=>getCacheSize()).then(bytes=>setCacheSize((bytes/1048576).toFixed(1)+' MB')).catch(()=>toast('清理失败'))}}]))}
      {fold('同步与备份')}
    </SettingRows></View>
    <Label muted size={13} bold>其他</Label>
    <View style={card}><SettingRows>
      <Debug />
      {fold('关于澄音')}
    </SettingRows></View>
  </Page>
}
