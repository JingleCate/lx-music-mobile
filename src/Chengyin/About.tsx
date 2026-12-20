import Brand from './Brand'
import { change, useLibraryValue } from './library'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { View, Text } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import { useTheme } from '@/store/theme/hook'
import { openUrl } from '@/utils/tools'
import { Button } from './gluestack'
import { Label, row, SettingTitle } from './Controls'
import { SettingRows, DialogButton } from './ui'
import Glyph from './Glyph'
import { cancelDownload, downloadUpdate, installUpdate, readDownload, subscribeDownload } from './updateDownload'
import { version } from './version'
import { useNotice } from './notice'
import { checkUpdates, compareVersions, type Release } from './updates'
import { neutral, settingCard, surfaceColor, secondary } from './design'

export default function About(){
  const t=useTheme()
  const toast=useNotice()
  const download=useSyncExternalStore(subscribeDownload,readDownload)
  const receiving=download.phase==='download'
  const verifying=download.phase==='verify'
  const installing=download.phase==='installing'
  const locked=receiving || verifying || installing
  const ready=download.phase==='ready'
  const progress=download.size?Math.min(1,download.bytes/download.size):0
  const mb=(n:number)=>(n/1048576).toFixed(1)

  const channel=useLibraryValue('updateChannel')??(version.includes('-')?'preview':'stable')
  const choose=(next:'preview'|'stable')=>{
    if(next===channel || locked)return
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
  const card=settingCard(t.isDark)
  const showTask=download.phase!=='idle' && (locked ||
    (channel==='preview' || !download.tag.includes('-')) && (!list.length || list[0].tag_name===download.tag))
  const newer=list.length>0 && compareVersions(list[0].tag_name,version)>0
  const section=(title:string,icon:string,body:string)=><View>
    <Button accessibilityState={{expanded:expanded===title}} style={[row,{minHeight:56,justifyContent:'space-between'}]} onPress={()=>expand(expanded===title?'':title)}>
      <SettingTitle icon={icon} title={title}/><Glyph name={expanded===title?'chevron-down':'chevron-right'} color={secondary(t.isDark)} size={18}/>
    </Button>
    {expanded===title&&<Text selectable style={{color:t['c-font'],fontSize:14,lineHeight:23,paddingBottom:16}}>{body}</Text>}
  </View>
  return <>
    <View style={[card,{gap:16,paddingVertical:16,marginTop:0}]}>
      <View style={[row,{gap:12}]}>
        <View style={{backgroundColor:'#fff',borderRadius:16}}><Brand/></View>
        <View style={{flex:1,gap:4}}>
          <Label size={19} bold>澄音</Label>
          <Label muted size={13}>{version} · ARM64</Label>
        </View>
      </View>
      <View style={{gap:8}}>
      <Label muted size={13}>更新通道</Label>
      <View style={[row,{backgroundColor:neutral(t.isDark),borderRadius:12,padding:4}]}>

        {(['stable','preview'] as const).map(id=><Button key={id} disabled={locked} accessibilityRole="radio" accessibilityState={{checked:channel===id}} onPress={()=>choose(id)}
          style={({pressed})=>[row,{gap:6,flex:1,justifyContent:'center',minHeight:40,borderRadius:8,opacity:pressed?0.7:1,backgroundColor:channel===id?surfaceColor(t.isDark):'transparent'}]}>
          {channel===id&&<Glyph name="check" color={t['c-primary-font-active']} size={18}/>}
          <Label active={channel===id} bold={channel===id}>{id==='stable'?'正式版':'预览版'}</Label>
        </Button>)}
      </View>
      </View>
      {showTask && <View style={{gap:8}}>
        <View style={[row,{justifyContent:'space-between'}]}>
          <Label medium>{download.tag}</Label>
          {receiving && <Label numeric size={13} muted>{mb(download.bytes)} / {mb(download.size)} MB</Label>}
        </View>
        {(receiving||verifying) && <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:Math.round(progress*100)}}
          style={{height:5,borderRadius:3,backgroundColor:neutral(t.isDark),overflow:'hidden'}}>
          <View style={{height:5,width:(progress*100+'%') as `${number}%`,backgroundColor:t['c-primary']}}/>
        </View>}
        <Label muted size={13} lines={0}>{download.message || (verifying?'正在校验安装包…':'正在下载 '+Math.round(progress*100)+'%')}</Label>
      </View>}
      {!!status && !showTask && <Label active={newer} lines={2}>{status}</Label>}
      <View style={[row,{gap:8}]}>
        {locked ? <DialogButton label={receiving?'取消下载':installing?'正在安装':'正在校验'} busy={!receiving} press={cancelDownload}/> : <>
          <DialogButton primary={!newer && !(ready && showTask)} busy={busy} label={busy?'检查中':status?'重新检查':'检查更新'} icon="refresh-cw" press={()=>{void check()}}/>
          {ready && showTask ? <DialogButton primary disabled={busy} label="安装更新" icon="download-outline" press={()=>{void installUpdate()}}/>
            : newer && <DialogButton primary disabled={busy} label={showTask?'重新下载':'下载更新'} icon="download-outline" press={()=>{void downloadUpdate(list[0])}}/>}
        </>}
      </View>
    </View>
    <Label muted bold size={13}>应用资料</Label>
    <View style={card}><SettingRows>
      {section('更新记录','later',version+'\n'+(notes||'· 优化迷你播放器展开时的背景衔接\n· 新增澄音橙主题和亮绿色调\n· 支持应用内下载更新和系统文件导出\n· 优化榜单取色与长歌单自动加载'))}
      {section('应用信息','information-circle-outline','包名  app.chengyin.mobile\n当前版本  '+version+'\n适用架构  ARM64\n基于 LX Music Mobile 的独立 Android 分支。')}
      {section('隐私与数据','server-outline','检查和下载更新会访问 GitHub。安装前会校验文件和签名，并由系统请求确认。开启锁屏歌词后，系统及有媒体读取权限的应用可获取歌词。同步使用你设置的服务器。音源脚本启用后可访问网络，请只导入可信脚本。卸载前请将歌单导出到应用外。')}
      {section('开源许可与使用说明','book-open','基于 lyswhut 与贡献者的 LX Music Mobile 修改，遵循 Apache License 2.0。界面图标使用 Lucide（ISC / MIT 许可）。应用不附带音乐或音源脚本。')}
    </SettingRows></View>
    <View style={[row,{gap:12}]}>
      <DialogButton icon="copy" label="复制版本" press={()=>{Clipboard.setString('澄音 '+version+' ARM64');toast('已复制版本信息')}}/>
      <DialogButton icon="link" label="项目主页" press={()=>{void openUrl('https://github.com/JingleCate/lx-music-mobile')}}/>
    </View>
  </>
}
