import { modeOptions, playModes } from './playMode'
import { secondary, settingCard, control, space, dockOverlap } from './design'
import { Page, RetainedPage } from './Entrance'
import { Pulse } from './Motion'
import About from './About'
import { clearCache, getCacheSize } from '@/plugins/player/utils'
import { SettingTitle } from './Controls'
import { FieldInput, Button } from './gluestack'
import { SettingRows, Toggle } from './ui'
import { Dialog, ChoiceRow, DialogButton } from './ui'
import { textSize, neutral } from './design'
import { ScrollView, BackHandler } from 'react-native'
import Debug from './Debug'
import Glyph, { IconTile } from './Glyph'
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
import { type Scope, snapshotInfo, snapshot, restoreSnapshot, handleImportList, handleExportList } from './backupActions'
import { toast } from '@/utils/tools'
import { Label, row, Action } from './Controls'
import { version } from './version'
import Appearance from './Appearance'
import { change, platforms, useLibraryValue } from './library'

const settingIcons:Record<string,string>={
  音乐平台:'platform',自定义音源:'radio-outline',默认音质:'quality',播放模式:'repeat',
  歌词字号:'font-size',对齐方式:'align',清空最近播放:'trash-2',清理播放缓存:'storage',
  同步与备份:'backup',关于澄音:'information-circle-outline',音源测试:'activity',移除音源:'trash-2',
}

export default function Preferences({active}:{active:boolean}) {
  const theme = useTheme()
  const [cacheSize, setCacheSize]=useState('')
  useEffect(()=>{
    if(!active)return
    let live=true
    const read=()=>{void getCacheSize().then(bytes=>{if(live)setCacheSize((bytes/1048576).toFixed(1)+' / 512 MB')}).catch(()=>{if(live)setCacheSize('读取失败')})}
    read()
    const timer=setInterval(read,30000)
    return ()=>{live=false;clearInterval(timer)}
  },[active])
  const quality=useSettingValue('player.playQuality')
  const playMode=useSettingValue('player.togglePlayMethod')
  const font=useSettingValue('playDetail.vertical.style.lrcFontSize')
  const align=useSettingValue('playDetail.style.align')
  const translation=useSettingValue('player.isShowLyricTranslation')
  const lockLyrics=useSettingValue('player.lockScreenLyrics')
  const timeline=useSettingValue('playDetail.isShowLyricProgressSetting')
  type Choice = {selected?:boolean,text:string,style?:string,onPress?:()=>void}
  const [prompt, ask] = useState<{title:string,message:string,actions:Choice[]}>()
  const alert=(title:string,message:string,actions:Choice[]=[{text:'确定'}])=>ask({title,message,actions})
  const choices=<K extends keyof LX.AppSetting,>(key:K,title:string,values:[LX.AppSetting[K],string][])=>{
    const current = {'player.playQuality':quality,'player.togglePlayMethod':playMode,'playDetail.vertical.style.lrcFontSize':font,'playDetail.style.align':align}
    alert(title,'',values.map(([value,text])=>({text,selected:Reflect.get(current,key)===value,onPress:()=>updateSetting({[key]:value})})))
  }
  const qualityOptions:[LX.Quality,string][]=[['128k','标准'],['320k','高品质'],['flac','无损'],['flac24bit','高解析无损']]

  const picker = useRef<ChoosePathType>(null)
  const mode = useRef<'source' | 'import'>('source')
  const pick = (type: typeof mode.current) => {
    mode.current = type
    picker.current?.show({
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
  const hotSearch=useLibraryValue('hotSearch') ?? true
  const logSearch = useSettingValue('search.isShowHistorySearch')
  const selected = useSettingValue('common.apiSource')
  const status = useStatus()
  const [panel, open] = useState('')
  const nested=panel==='同步与备份'||panel==='关于澄音'
  const [scope,setScope]=useState<Scope>('all')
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
    if (!active || !panel) return
    const back = BackHandler.addEventListener('hardwareBackPress', () => { open(''); return true })
    return () => back.remove()
  }, [active,panel])
  const line = { ...row, justifyContent: 'space-between' as const, minHeight: control.row, gap:8 }
  const card = settingCard(theme.isDark)
  const option=(icon:string,title:string,value:string,press:()=>void)=><Button style={({pressed})=>[line,{opacity:pressed?0.58:1}]} onPress={press}>
    {({pressed})=><><Pulse pressed={pressed} depth={0.96}><SettingTitle title={title} icon={icon}/></Pulse>
    <View style={[row,{gap:4,maxWidth:'45%'}]}><View style={{flexShrink:1}}><Label muted size={13}>{value}</Label></View><Glyph name="chevron-right" size={18} color={theme['c-font-label']}/></View></>}
  </Button>
  const fold = (title:string)=>option(settingIcons[title],title,
    title==='关于澄音'?version:enabled?(sync.status?'已连接':'未连接'):'同步已关闭',()=>open(title))
  const padding={padding:space.page,paddingBottom:space.page+dockOverlap}
  const child=nested && <ScrollView contentContainerStyle={padding}>
    <View style={[row,{marginLeft:-12,marginBottom:16,gap:4}]}><Action icon="chevron-left" title="返回设置" press={() => open('')} /><Label bold size={22}>{panel}</Label></View>
    {panel === '关于澄音' ? <About/> : <>
      <View style={[card,{paddingVertical:16,gap:16}]}>
        <View style={[row,{gap:12}]}>
          <IconTile icon="backup"/>
          <View style={{flex:1,gap:4}}>
            <Label bold size={15}>设备同步</Label>
            <Label muted size={13} active={enabled&&sync.status}>{connecting?'正在切换':!enabled?'同步已关闭':sync.status?'已连接':needsCode?'需要连接码':sync.message===SYNC_CODE.connecting?'连接中…':'未连接'}</Label>
          </View>
          <Toggle disabled={connecting} label="设备同步" value={enabled} onChange={value=>{void toggleSync(value)}}/>
        </View>
        <View style={[row,{height:48,paddingHorizontal:12,gap:8,borderRadius:12,backgroundColor:neutral(theme.isDark)}]}>
          <Glyph name="server-outline" size={20} color={theme['c-font-label']}/>
          <FieldInput editable={!enabled&&!connecting} autoCapitalize="none" autoCorrect={false} value={host} onChangeText={setHost} placeholder="同步服务器地址" placeholderTextColor={secondary(theme.isDark)} style={input}/>
        </View>
        {enabled && needsCode && <View style={[row,{gap:8,height:52}]}>
          <FieldInput style={input} value={code} onChangeText={setCode} secureTextEntry placeholder="连接码" placeholderTextColor={secondary(theme.isDark)}/>
          <DialogButton primary label="验证" disabled={!code.trim()||connecting} press={()=>{
            connectingNow(true)
            void connectServer(host.trim(),code).then(()=>setCode('')).catch(()=>toast('连接失败，请检查连接码')).finally(()=>connectingNow(false))
          }}/>
        </View>}
        {enabled&&!sync.status&&!needsCode&&sync.message!==SYNC_CODE.connecting&&<View style={row}><DialogButton icon="refresh-cw" label="重新连接" busy={connecting} press={()=>{void toggleSync(true)}}/></View>}
        <Label muted size={13} lines={0}>{enabled?'关闭同步后可修改地址。':'填写服务器地址后开启同步。'}</Label>
      </View>
      <Label muted bold size={13}>恢复范围 · 适用于本机恢复与文件导入</Label>
      <View style={[row,{flexWrap:'wrap',gap:8,marginVertical:12}]}>
        {([['all','全部'],['lists','本地歌单'],['saved','在线收藏'],['recent','最近播放'],['preferences','界面偏好']] as const).map(([id,name])=>
          <Button key={id} disabled={backupBusy} accessibilityState={{selected:scope===id}} onPress={()=>setScope(id)} style={{padding:12,borderRadius:14,backgroundColor:scope===id?theme['c-primary-alpha-800']:neutral(theme.isDark)}}><Label active={scope===id} size={14}>{name}</Label></Button>)}
      </View>
      <Label muted bold size={13}>本机备份</Label>
      <View style={[card,{paddingVertical:16,gap:16}]}>
        <SettingTitle icon="save-outline" title={backupError?'读取备份失败':backup?'最近一次备份':backup===null?'暂无本机备份':'正在读取备份…'}/>
        {backup&&!backupError&&<View style={{backgroundColor:neutral(theme.isDark),borderRadius:12,padding:16,gap:4}}>
          <Label bold size={19}>{backup.count} 个歌单 · {backup.tracks} 首</Label>
          <Label size={13} muted>{new Date(backup.saved).toLocaleString()}</Label>
        </View>}
        <View style={[row,{gap:8}]}>
          <DialogButton primary busy={backupBusy} icon="save-outline" label="立即备份" press={()=>{void perform(async()=>{await snapshot();toast('已备份到本机')})}}/>
          <DialogButton disabled={!backup||backupBusy||backupError} icon="refresh-cw" label="恢复备份" press={()=>{void perform(()=>restoreSnapshot(scope))}}/>
        </View>
        <Label muted size={13} lines={0}>备份歌单、在线收藏、最近播放和澄音界面偏好。音频、音源脚本和连接信息不包含在内。</Label>
      </View>
      <Label muted bold size={13}>歌单文件</Label>
      <View style={card}><SettingRows>
        {option('download-outline','导入备份或歌单','选择文件',()=>{if(!backupBusy)pick('import')})}
        {option('save-outline','导出澄音备份','全部',()=>{void perform(()=>handleExportList(true))})}
        {option('share-outline','导出歌单',backupBusy?'处理中…':'另存为',()=>{void perform(handleExportList)})}
      </SettingRows></View>
    </>}
  </ScrollView>
  return <Page depth={nested?1:0}>
    <RetainedPage hidden={nested}><ScrollView contentContainerStyle={padding}>
    <View style={[row, { justifyContent: 'space-between',minHeight:44 }]}>
      <Label size={textSize.title} bold>设置</Label>
    </View>
    <View style={[card, { marginTop: 16 }]}><Appearance /></View>
    <Label muted size={13} bold>播放与音源</Label>
    <View style={card}><SettingRows>
      {option(settingIcons.音乐平台,'音乐平台',platforms.find(([id])=>id===platform)?.[1]??'',()=>pickPlatform(true))}
      {option(settingIcons.自定义音源,'自定义音源',sources.find(item=>item.id===selected)?.name||'未启用',()=>open('音源'))}
      {option(settingIcons.默认音质,'默认音质',qualityOptions.find(v=>v[0]===quality)?.[1]??quality,()=>choices('player.playQuality','默认音质',qualityOptions))}
      {option(settingIcons.播放模式,'播放模式',playModes[playMode].label,()=>choices('player.togglePlayMethod','播放模式',modeOptions))}
    </SettingRows></View>
    <Label muted size={13} bold>歌词与交互</Label>
    <View style={card}><SettingRows>
      {option(settingIcons.歌词字号,'歌词字号',String(font/10),()=>choices('playDetail.vertical.style.lrcFontSize','歌词字号',[[180,'小'],[210,'标准'],[240,'大'],[270,'特大']]))}
      {option(settingIcons.对齐方式,'对齐方式',align==='center'?'居中':align==='left'?'左对齐':'右对齐',()=>choices('playDetail.style.align','对齐方式',[['left','左对齐'],['center','居中'],['right','右对齐']]))}
      <View style={line}><SettingTitle title="显示翻译" icon="language-outline"/><Toggle label="显示翻译" value={translation} onChange={v=>updateSetting({'player.isShowLyricTranslation':v})}/></View>
      <View style={line}><SettingTitle title="歌词时间轴" icon="captions"/><Toggle label="歌词时间轴" value={timeline} onChange={v=>updateSetting({'playDetail.isShowLyricProgressSetting':v})}/></View>
      <View style={{paddingVertical:8}}>
        <View style={line}><SettingTitle title="流体云歌词" icon="lock"/><Toggle label="流体云歌词" value={lockLyrics} onChange={value=>updateSetting({'player.lockScreenLyrics':value})}/></View>
        <View style={{paddingLeft:44,paddingBottom:4}}><Label muted size={13} lines={0}>将带时间轴的歌词共享给系统和可读取媒体信息的应用。显示效果取决于系统支持。</Label></View>
      </View>
    </SettingRows></View>
    <Dialog icon={settingIcons.自定义音源} title="自定义音源" scroll={false} visible={panel === '音源'} dismiss={() => open('')}>
        <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled">
      <View style={[row,{gap:8,marginBottom:12}]}>
        <DialogButton label="文件导入" icon="folder-plus" press={()=>pick('source')}/>
        <DialogButton label="链接导入" primary={more==='link'} icon="link" press={()=>show(more==='link'?'':'link')}/>
      </View>
      {more === 'link' && <View style={[row,{gap:8,backgroundColor:neutral(theme.isDark),paddingHorizontal:12,borderRadius:12,marginBottom:16}]}>
        <FieldInput autoFocus keyboardType="url" autoCorrect={false} style={input} placeholderTextColor={secondary(theme.isDark)} placeholder="音源链接" value={url} autoCapitalize="none" onChangeText={setUrl} />
        <Button disabled={busy||!url.trim()} style={{minHeight:44,justifyContent:"center",opacity:url.trim()?1:0.45}} onPress={() => { void download() }}><Label active>{busy ? '下载中' : '导入'}</Label></Button>
      </View>}
      <View style={{marginTop:12,marginBottom:8}}><Label muted size={13}>{sources.length?'已导入':'尚未导入音源'}</Label></View>
      {sources.map(item => {
        const active = selected === item.id
        const state = !active ? '点击启用' : status.status ? '已加载 · ' + Object.keys(global.lx.qualityList).length + ' 个平台 · ' + [...new Set(Object.values(global.lx.qualityList).flat())].join(' / ') : status.message === 'initing' ? '正在初始化' : status.message || '加载失败'
        return <View key={item.id} style={[row,{paddingLeft:12,gap:8,borderRadius:12,marginBottom:8,backgroundColor:active?theme['c-primary-alpha-800']:neutral(theme.isDark)}]}>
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
        <View style={[row,{marginTop:16}]}><DialogButton primary label="完成" press={()=>open('')}/></View>
    </Dialog>
    <Dialog visible={!!prompt} dismiss={()=>ask(undefined)} title={prompt?.title}
      danger={prompt?.actions.some(a=>a.style==='destructive'||a.text==='清空'||a.text==='清理')}
      icon={settingIcons[prompt?.title.replace(/？$/,'')??'']??'warning'}>
      {!!prompt?.message && <Label muted lines={0}>{prompt.message}</Label>}
      {prompt?.actions[0].selected!==undefined ?
        <View style={{gap:7}}>{prompt.actions.map(a=><ChoiceRow key={a.text} label={a.text} selected={!!a.selected} press={()=>{ask(undefined);a.onPress?.()}}/>)}</View>
        : <View style={[row,{gap:10}]}>{prompt?.actions.map(a=><DialogButton key={a.text} label={a.text} primary={a.text!=='取消'}
          danger={a.style==='destructive'||a.text==='清空'||a.text==='清理'} press={()=>{ask(undefined);a.onPress?.()}}/>)}</View>}
    </Dialog>
    <Label muted size={13} bold>数据管理</Label>
    <Dialog title="音乐平台" icon={settingIcons.音乐平台} visible={picking} dismiss={()=>pickPlatform(false)}>
      <View style={{gap:6}}>{platforms.map(([id,title])=><ChoiceRow key={id} label={title} selected={platform===id} press={()=>{change(()=>({platform:id}));pickPlatform(false)}}/>)}</View>
    </Dialog>
    <View style={card}><SettingRows>
      <View style={line}><SettingTitle title="记录搜索历史" icon="history"/>
        <Toggle label="记录搜索历史" value={logSearch}
          onChange={value => updateSetting({ 'search.isShowHistorySearch': value })} />
      </View>
      <View style={line}><SettingTitle title="显示热门搜索" icon="search"/>
        <Toggle label="显示热门搜索" value={hotSearch} onChange={value=>change(()=>({hotSearch:value}))}/>
      </View>
      {fold('同步与备份')}
      {option(settingIcons.清理播放缓存,'清理播放缓存',cacheSize,()=>alert('清理播放缓存？','播放缓存上限为 512 MB，空间不足时自动清理最久未使用的内容。手动清理会保留歌单和本地歌曲。',[{text:'取消'},{text:'清理',onPress:()=>{void clearCache().then(()=>getCacheSize()).then(bytes=>setCacheSize((bytes/1048576).toFixed(1)+' / 512 MB')).catch(()=>toast('清理失败'))}}]))}
      <Button style={line} onPress={() => alert('清空最近播放？', '歌单不受影响', [{ text: '取消' }, { text: '清空', onPress: () => change(() => ({ recent: [] })) }])}><SettingTitle title="清空最近播放" icon={settingIcons.清空最近播放}/></Button>
    </SettingRows></View>
    <Label muted size={13} bold>其他</Label>
    <View style={card}><SettingRows>
      <Debug />
      {fold('关于澄音')}
    </SettingRows></View>
    </ScrollView></RetainedPage>
    {child}
    <ChoosePath ref={picker} onConfirm={path => {
      if (mode.current === 'source') handleImportLocalFile(path)
      else void perform(async()=>{await handleImportList(path,scope)})
    }} />
  </Page>
}
