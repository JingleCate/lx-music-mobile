export const sessionStatus={message:'未发送'}
// ColorOS reads a JSON string from the existing session's lyricInfo field.
const two=(n:number)=>String(n).padStart(2,'0')
const time=(ms:number)=>two(Math.floor(ms/60000))+':'+two(Math.floor(ms/1000)%60)+'.'+String(ms%1000).padStart(3,'0')
function parse(text:string|null) {
  const lines=new Map<number,string>()
  for(const line of (text??'').split(/\r?\n/)){
    const tags=line.match(/^(?:\s*\[\d+:\d+(?:\.\d{1,3})?\])+/)?.[0]
    if(!tags)continue
    const value=line.slice(tags.length).trim()
    if(!value)continue
    for(const tag of tags.matchAll(/\[(\d+):(\d+)(?:\.(\d{1,3}))?\]/g)){
      const ms=(+tag[1]*60 + +tag[2])*1000+Number((tag[3]??'').padEnd(3,'0'))
      if(ms<86400000)lines.set(ms,value)
    }
  }
  return [...lines].sort(([a],[b])=>a-b)
}

export function lockLyrics(song:Pick<LX.Player.MusicInfo,'id'|'name'|'singer'|'lrc'|'lxlrc'|'tlrc'>,translation:boolean) {
  if(!song.id || song.lrc==null)return ''
  const lines=parse(song.lrc)
  const base={songId:song.id,songName:song.name,artist:song.singer,lyricType:0}
  const empty=JSON.stringify({...base,lyric:'',noLyric:true,noLyricReason:'unavailable'})
  if(!lines.length)return empty
  const translated=new Map(translation?parse(song.tlrc):[])
  const words=new Map(parse(song.lxlrc))
  let lyric='',translationLyric='',rawLyric=''
  let timed=false
  for(const [i,[start,text]] of lines.entries()){
    const prefix='['+time(start)+']'
    lyric+=prefix+text+'\n'
    const tr=translated.get(start)
    if(tr && tr!==text)translationLyric+=prefix+tr+'\n'
    const parts=[...(words.get(start)??'').matchAll(/<(\d+),(\d+)>([^<]+)/g)]
    const limit=lines[i+1]?.[0]??86400000
    let at=start,end=start,raw=''
    for(const [,offset,duration,word] of parts){
      const next=start+Number(offset)
      if(next<at || next>=limit || !Number(duration)){raw='';break}
      at=next
      end=Math.min(limit,at+Number(duration))
      raw+='<'+time(at)+'>'+word
    }
    if(raw && parts.map(p=>p[3]).join('').trim()===text){
      rawLyric+=prefix+raw+'<'+time(end)+'>\n'
      timed=true
    }else rawLyric+=prefix+text+'\n'
  }
  // Leave room for artwork and other metadata in the Android Binder transaction.
  const payload={...base,lyric,noLyric:false}
  const max=48000
  const basic=JSON.stringify(payload)
  if(basic.length>max)return empty
  const withTranslation=translationLyric?JSON.stringify({...payload,translationLyric}):basic
  const full=timed?JSON.stringify({...payload,translationLyric:translationLyric||undefined,rawLyric}):withTranslation
  return full.length<=max?full:withTranslation.length<=max?withTranslation:basic
}
