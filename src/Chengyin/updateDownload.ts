import { NativeModules } from 'react-native'
import * as FS from 'react-native-fs'
import { checksumFor, packageFor, type Release } from './updates'

type Phase='idle'|'download'|'verify'|'ready'|'installing'|'failed'
type State={phase:Phase,tag:string,bytes:number,size:number,message:string}
const idle:State={phase:'idle',tag:'',bytes:0,size:0,message:''}
let state=idle
type Task={controller:AbortController,job?:number}
let task:Task|undefined
const listeners=new Set<()=>void>()
export function subscribeDownload(fn:()=>void){
  listeners.add(fn)
  return ()=>{listeners.delete(fn)}
}
export function readDownload(){return state}
function publish(next:Partial<State>){
  state={...state,...next}
  listeners.forEach(fn=>fn())
}
const folder=FS.CachesDirectoryPath+'/chengyin-update'
const apk=folder+'/update.apk'
let expected=''
export function cancelDownload(){
  if(!task || state.phase!=='download')return
  task.controller.abort()
  if(task.job!==undefined)FS.stopDownload(task.job)
  publish({message:'正在取消…'})
}

export async function downloadUpdate(release:Release){
  if(task || state.phase==='installing')return
  const current:Task={controller:new AbortController()}
  task=current
  let timedOut=false
  const signal=current.controller.signal
  const temp=folder+'/update.part'
  const remove=async(path:string)=>{if(await FS.exists(path))await FS.unlink(path)}
  publish({...idle,phase:'download',tag:release.tag_name})
  try{
    const file=packageFor(release)
    publish({size:file.size})
    await FS.mkdir(folder)
    await remove(temp)
    let digest=file.digest
    if(!digest){
      const timer=setTimeout(()=>{timedOut=true;current.controller.abort()},15000)
      try{
        const response=await fetch(file.checksums,{signal})
        if(!response.ok)throw Error('获取校验信息失败')
        digest=checksumFor(await response.text(),file.name)
      }finally{clearTimeout(timer)}
    }
    if(signal.aborted)throw Error('cancelled')
    const job=FS.downloadFile({
      fromUrl:file.url,toFile:temp,connectionTimeout:15000,readTimeout:30000,progressInterval:200,
      progress:({bytesWritten})=>{
        if(task===current && !signal.aborted && state.phase==='download')publish({bytes:bytesWritten})
      },
    })
    current.job=job.jobId
    const result=await job.promise
    if(signal.aborted)throw Error('cancelled')
    if(result.statusCode!==200 || result.bytesWritten!==file.size)throw Error('安装包不完整，请重试')
    publish({phase:'verify',bytes:file.size})
    if((await FS.hash(temp,'sha256')).toLowerCase()!==digest)throw Error('安装包校验失败，请重新下载')
    await remove(apk)
    await FS.moveFile(temp,apk)
    expected=digest
    publish({phase:'ready',message:'下载完成，文件校验通过'})
  }catch(error){
    await remove(temp).catch(()=>{})
    if(timedOut)publish({phase:'failed',message:'获取校验信息超时，请重试'})
    else if(signal.aborted)publish(idle)
    else publish({phase:'failed',message:error instanceof Error && /[一-龥]/.test(error.message)?error.message:'下载失败，请检查网络和可用空间'})
  }finally{task=undefined}
}

export async function installUpdate(){
  if(state.phase!=='ready')return
  publish({phase:'installing',message:'正在核对安装包…'})
  try{
    if(!(await FS.exists(apk)) || (await FS.hash(apk,'sha256')).toLowerCase()!==expected){
      publish({phase:'failed',message:'安装包已失效，请重新下载'})
      return
    }
    const result=await NativeModules.UtilsModule.installChengyinUpdate(state.tag.slice(1))
    publish({phase:'ready',message:result==='permission'?'允许澄音安装应用后，返回此页再次点安装。':'请在系统安装界面确认。'})
  }catch(error){
    const invalid=(error as {code?:string}).code==='INVALID_UPDATE'
    publish({phase:invalid?'failed':'ready',message:invalid?'安装包版本或签名不匹配，已阻止安装。':'无法启动安装，请检查系统安装权限。'})
  }
}
