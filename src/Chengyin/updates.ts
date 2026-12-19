import { version } from './version'

export function compareVersions(a:string,b:string) {
  const parse=(tag:string)=>{
    const m=/^v?(\d+)\.(\d+)\.(\d+)(?:-(beta|rc)\.(\d+))?$/.exec(tag)
    if(!m) throw Error('无法识别版本号')
    return [Number(m[1]),Number(m[2]),Number(m[3]),m[4]==='beta'?0:m[4]==='rc'?1:2,Number(m[5]??0)]
  }
  const x=parse(a), y=parse(b)
  for(let i=0;i<x.length;i++) if(x[i]!==y[i]) return x[i]-y[i]
  return 0
}

export type Release = {tag_name:string,body?:string,published_at:string, draft:boolean,prerelease:boolean,assets:{name:string,size?:number,digest?:string|null}[]}
export function packageFor(release:Release) {
  const tag=release.tag_name
  if(!/^v\d+\.\d+\.\d+(-(beta|rc)\.\d+)?$/.test(tag) || release.draft || compareVersions(tag,version)<=0)throw Error('版本不可用')
  const name='Chengyin-'+tag+'-arm64-v8a.apk'
  const file=release.assets.find(asset=>asset.name===name)
  if(!file || !file.size || !Number.isSafeInteger(file.size) || file.size<1)throw Error('没有匹配的安装包')
  const root='https://github.com/JingleCate/lx-music-mobile/releases/download/'+tag+'/'
  const digest=file.digest?.match(/^sha256:([a-f0-9]{64})$/i)?.[1].toLowerCase()
  if(!digest && !release.assets.some(asset=>asset.name==='SHA256SUMS'))throw Error('缺少安装包校验信息')
  return {name,tag,size:file.size,url:root+name,digest,checksums:root+'SHA256SUMS'}
}

export function checksumFor(text:string,name:string){
  for(const line of text.split(/\r?\n/)){
    const match=/^([a-f0-9]{64})\s+\*?(.+)$/i.exec(line.trim())
    if(match?.[2]===name)return match[1].toLowerCase()
  }
  throw Error('未找到安装包校验值')
}

export type Channel = 'stable' | 'preview'
export function compatibleReleases(data:Release[],installed=version,channel:Channel=installed.includes('-')?'preview':'stable') {
  return data.filter(r=>!r.draft && (channel==='preview' || (!r.prerelease && !r.tag_name.includes('-'))) &&
    /^v\d+\.\d+\.\d+(-(beta|rc)\.\d+)?$/.test(r.tag_name) &&
    r.assets?.some(asset=>/^Chengyin-.*arm64.*\.apk$/i.test(asset.name)))
    .sort((a,b)=>compareVersions(b.tag_name,a.tag_name))
}
export async function checkUpdates(signal:AbortSignal,channel?:Channel) {
  const response=await fetch('https://api.github.com/repos/JingleCate/lx-music-mobile/releases?per_page=30',{signal,headers:{Accept:'application/vnd.github+json'}})
  if(response.status===403 || response.status===429) throw Error('请求受限，请稍后重试')
  if(!response.ok) throw Error('版本服务暂不可用')
  const list=compatibleReleases(await response.json(),version,channel)
  if(!list.length) throw Error(channel==='stable'?'暂未找到正式版安装包':'没有可核实的安装包')
  return list
}
