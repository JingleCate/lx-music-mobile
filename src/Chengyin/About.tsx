import Brand from './Brand'
import { change, useLibraryValue } from './library'
import { useEffect, useRef, useState } from 'react'
import { View, Text } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import { useTheme } from '@/store/theme/hook'
import { openUrl } from '@/utils/tools'
import { Button } from './gluestack'
import { Label, row, SettingTitle } from './Controls'
import { SettingRows, DialogButton } from './ui'
import Glyph from './Glyph'
import { version, releases } from './version'
import { useNotice } from './notice'
import { checkUpdates, compareVersions, type Release } from './updates'
import { neutral, panel, surfaceColor } from './design'

export default function About(){
  const t=useTheme()
  const toast=useNotice()
  const channel=useLibraryValue('updateChannel')??(version.includes('-')?'preview':'stable')
  const choose=(next:'preview'|'stable')=>{
    if(next===channel)return
    active.current?.abort()
    active.current=null
    wait(false)
    set([])
    report('')
    change(()=>({updateChannel:next}))
  }
  const [list,set]=useState<Release[]>([])
  const [notes,setNotes]=useState('')
  const [busy,wait]=useState(false)
  const [status,report]=useState('')
  const [expanded,expand]=useState('')
  const active=useRef<AbortController|null>(null)
  useEffect(()=>()=>{active.current?.abort();active.current=null},[])
  const check=async()=>{
    if(active.current) return
    const controller=new AbortController()
    active.current=controller
    const timeout=setTimeout(()=>controller.abort(),12000)
    wait(true)
    report('')
    try{
      const result=await checkUpdates(controller.signal,channel)
      if(active.current!==controller) return
      set(result)
      const installed=result.find(r=>compareVersions(r.tag_name,version)===0)
      if(installed?.body?.trim()) setNotes(installed.body.trim())
      const newer=compareVersions(result[0].tag_name,version)>0
      report(newer?'发现新版本 '+result[0].tag_name:'当前通道没有更新版本')
    }catch(error){
      if(active.current!==controller) return
      set([])
      report(controller.signal.aborted?'请求超时，请重试':error instanceof Error && /[一-龥]/.test(error.message)?error.message:'连接失败，请检查网络')
    }finally{
      clearTimeout(timeout)
      if(active.current===controller){active.current=null;wait(false)}
    }
  }
  const card={...panel(t.isDark),paddingHorizontal:16,marginBottom:18}
  const newer=list.length>0 && compareVersions(list[0].tag_name,version)>0
  const section=(title:string,icon:string,body:string)=><View>
    <Button accessibilityState={{expanded:expanded===title}} style={[row,{minHeight:56,justifyContent:'space-between'}]} onPress={()=>expand(expanded===title?'':title)}>
      <SettingTitle icon={icon} title={title}/><Glyph name={expanded===title?'chevron-down':'chevron-right'} color={t['c-font-label']} size={20}/>
    </Button>
    {expanded===title&&<Text selectable style={{color:t['c-font'],fontSize:14,lineHeight:23,paddingBottom:16}}>{body}</Text>}
  </View>
  return <>
    <View style={[card,{gap:14,paddingVertical:18}]}>
      <View style={[row,{gap:14}]}>
        <View style={{backgroundColor:'#fff',borderRadius:18}}><Brand/></View>
        <View style={{flex:1,gap:3}}>
          <Label size={22} bold>澄音</Label>
          <Label muted size={13}>{version} · ARM64</Label>
        </View>
      </View>
      <View style={{gap:8}}>
      <Label muted size={13}>更新通道</Label>
      <View style={[row,{backgroundColor:neutral(t.isDark),borderRadius:14,padding:4}]}>

        {(['stable','preview'] as const).map(id=><Button key={id} accessibilityRole="radio" accessibilityState={{checked:channel===id}} onPress={()=>choose(id)}
          style={({pressed})=>[row,{gap:6,flex:1,justifyContent:'center',minHeight:40,borderRadius:11,opacity:pressed?0.7:1,backgroundColor:channel===id?surfaceColor(t.isDark):'transparent'}]}>
          {channel===id&&<Glyph name="check" color={t['c-primary-font-active']} size={18}/>}
          <Label active={channel===id} bold={channel===id}>{id==='stable'?'正式版':'预览版'}</Label>
        </Button>)}
      </View>
      <Label muted size={12} lines={2}>{channel==='stable'?'仅检查正式版，不会降级当前版本。':'同时检查正式版、测试版和候选版。'}</Label>
      </View>
      {!!status&&<Label active={!!list.length} lines={2}>{status}</Label>}
      <View style={[row,{gap:8}]}>
        <DialogButton primary={!newer} busy={busy} label={busy?'检查中':status?'重新检查':'检查更新'} icon="refresh-cw" press={()=>{void check()}}/>
        {newer&&<DialogButton primary label="前往下载" icon="download-outline" press={()=>{void openUrl(releases+'/tag/'+list[0].tag_name)}}/>}
      </View>
    </View>
    <View style={card}><SettingRows>
      {section('更新记录','later',version+'\n'+(notes||'· 播放背景随封面配色流动，修复动画循环异常\n· 音乐库切页保留位置，歌单可直接改名\n· 优化弹窗、底栏和播放页收回动效\n· 播放缓存上限调整为 512 MB'))}
      {section('应用信息','information-circle-outline','包名  app.chengyin.mobile\n当前版本  '+version+'\n适用架构  ARM64\n基于 LX Music Mobile 的独立 Android 分支。')}
      {section('隐私与数据','server-outline','检查更新会访问 GitHub。同步使用你设置的服务器。音源脚本启用后可访问网络，请只导入可信脚本。卸载前请将歌单导出到应用外。')}
      {section('开源许可与使用说明','book-open','基于 lyswhut 与贡献者的 LX Music Mobile 修改，遵循 Apache License 2.0。界面图标使用 Lucide（ISC / MIT 许可）。应用不附带音乐或音源脚本。')}
    </SettingRows></View>
    <View style={[row,{gap:10,paddingHorizontal:12}]}>
      <DialogButton icon="copy" label="复制版本" press={()=>{Clipboard.setString('澄音 '+version+' ARM64');toast('已复制版本信息')}}/>
      <DialogButton icon="link" label="项目主页" press={()=>{void openUrl('https://github.com/JingleCate/lx-music-mobile')}}/>
    </View>
  </>
}
