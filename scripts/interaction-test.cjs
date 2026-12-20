const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
function load(name, mocks) {
  const code = ts.transpileModule(fs.readFileSync('src/' + name + '.ts','utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const result = {}
  new Function('exports','require',code)(result, key => {
    if (!(key in mocks)) throw Error(key)
    return mocks[key]
  })
  return result
}
async function coverToneTest(){
  const reads=[]
  const timers=[]
  const effects=[]
  const {useCoverTone}=load('Chengyin/coverTone',{
    react:{useEffect:fn=>effects.push(fn),useSyncExternalStore:(_,read)=>read()},
    'react-native':{findNodeHandle:v=>v,NativeModules:{ChengyinArtwork:{sample:id=>new Promise(resolve=>reads.push({id,resolve}))}}}
  })
  const render=(url,id)=>{
    const tone=useCoverTone(url,true,{current:id})
    const original=global.setTimeout
    global.setTimeout=fn=>{timers.push(fn);return 0}
    try { effects.pop()() } finally {global.setTimeout=original}
    timers.splice(0).forEach(fn=>fn())
    return tone
  }
  render('a',1)
  render('a',2)
  reads[0].resolve('#345678')
  reads[1].resolve('#abcdef')
  await Promise.resolve()
  assert.equal(render('a',3),'#345678')
  assert.equal(reads.length,2)
  assert.equal(render(null,4),undefined)
  assert.equal(render('b',5),undefined)
  assert.equal(reads.length,3)
  const originalTimer=global.setTimeout
  try{
    global.setTimeout=fn=>{timers.push(fn);return 0}
    reads[2].resolve(null)
    await Promise.resolve()
    assert.equal(timers.length,1)
    timers.shift()()
    reads[3].resolve('#de7711')
    await Promise.resolve()
    assert.equal(render('b',6),'#de7711')
  }finally{global.setTimeout=originalTimer}
  console.log('Mini and player share first cover sample across remounts')
}
async function updatesTest(){
  const api=load('Chengyin/updates',{'./version':{version:'0.3.0-beta.5'}})
  const tags=['v0.3.0-beta.10','v0.3.0-beta.5','v0.3.0-rc.1','v0.3.0','v0.4.0','v0.5.0','v0.6.0']
  const releases=tags.map((tag_name,i)=>({tag_name,draft:i===4,prerelease:tag_name.includes('-'),assets:i>=5?[]:[{name:'Chengyin-'+tag_name+'-arm64-v8a.apk'}]}))
  assert.deepEqual(api.compatibleReleases(releases).map(r=>r.tag_name),[tags[3],tags[2],tags[0],tags[1]])
  assert.deepEqual(api.compatibleReleases(releases,'0.3.0').map(r=>r.tag_name),[tags[3]])
  assert.deepEqual(api.compatibleReleases(releases,'0.3.0-beta.5','stable').map(r=>r.tag_name),[tags[3]])
  assert.equal(api.compatibleReleases(releases,'0.3.0','preview').length,4)
  assert.equal(api.compatibleReleases([{...releases[0],prerelease:false}],'0.3.0','stable').length,0)
  const fetch=global.fetch
  try{
    global.fetch=async()=>({ok:false,status:403})
    await assert.rejects(api.checkUpdates(),/请求受限/)
    global.fetch=async()=>({ok:true,json:async()=>[]})
    await assert.rejects(api.checkUpdates(),/没有可核实/)
  }finally{global.fetch=fetch}
  const name='Chengyin-v0.3.0-arm64-v8a.apk', digest='a'.repeat(64)
  const release={...releases[3],assets:[{name,size:100,digest:'sha256:'+digest}]}
  assert.equal(api.checksumFor(digest+'  '+name,name),digest)
  assert.throws(()=>api.packageFor({...release,tag_name:'v1.2.3/../bad'}))
  let hash='',count=0,stopped=false
  const update=load('Chengyin/updateDownload',{
    './updates':api,
    'react-native':{NativeModules:{UtilsModule:{installChengyinUpdate:async version=>{
      assert.equal(version,'0.3.0')
      return ++count===1?'permission':'installer'
    }}}},
    'react-native-fs':{
      CachesDirectoryPath:'/cache',mkdir:async()=>{},exists:async()=>true,unlink:async()=>{},moveFile:async()=>{},
      hash:async()=>hash,stopDownload:id=>{stopped=id===3},
      downloadFile:({fromUrl,progress})=>{
        assert.equal(fromUrl,'https://github.com/JingleCate/lx-music-mobile/releases/download/v0.3.0/'+name)
        progress({bytesWritten:50})
        return {jobId:3,promise:Promise.resolve({statusCode:200,bytesWritten:100})}
      }
    }
  })
  const unsubscribe=update.subscribeDownload(()=>{
    if(update.readDownload().bytes===50)queueMicrotask(()=>{if(!stopped)update.cancelDownload()})
  })
  await update.downloadUpdate(release)
  unsubscribe()
  assert.ok(stopped)
  assert.equal(update.readDownload().phase,'idle')
  await update.downloadUpdate(release)
  await update.installUpdate()
  assert.equal(count,0)
  assert.equal(update.readDownload().phase,'failed')
  hash=digest
  await update.downloadUpdate(release)
  assert.equal(update.readDownload().phase,'ready')
  await update.installUpdate()
  assert.match(update.readDownload().message,/允许/)
  await update.installUpdate()
  assert.equal(count,2)
  hash=''
  await update.installUpdate()
  assert.equal(count,2)
  assert.equal(update.readDownload().phase,'failed')
  const prompts=load('Chengyin/prompts',{})
  const first=prompts.confirmDialog({message:'a'})
  const second=prompts.confirmDialog({message:'b'})
  const old=prompts.current()
  old.finish(undefined)
  old.finish(true)
  assert.equal(await first,undefined)
  assert.equal(prompts.current().message,'b')
  prompts.current().finish(false)
  assert.equal(await second,false)
  console.log('Release filtering, failed checks and confirmation cancellation passed')
}
async function libraryTest() {
  const writes = []
  const api = load('Chengyin/library',{
    './usePlaying':{},'@/config/constant':{},'@/store/player/hook':{},'./logic':{},
    react:{useSyncExternalStore:(_,read)=>read()},
    '@react-native-async-storage/async-storage':{default:{
      getItem:async()=>JSON.stringify({recent:[],pinned:[],order:[],motion:false}),
      setItem:async(_,json)=>writes.push(JSON.parse(json)),
    }},
  })
  api.change(()=>({accent:3}))
  api.change(()=>({accent:3}))
  api.change(()=>({recent:[{id:'x'}]}))
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(api.useLibraryValue('motion'),false)
  assert.equal(api.useLibraryValue('accent'),3)
  assert.equal(writes.length,2)
  assert.equal(writes[1].recent[0].id,'x')
  const local = load('core/init/deeplink/localTrack',{'@/utils/common':{formatPlayTime2:()=> '1:00'}})
  assert.equal(local.buildLocalMusicInfoByFilePath({path:'/a.b.mp3',name:'a.b.mp3'}).name,'a.b')
  assert.equal(local.buildLocalMusicInfo('/a.mp3',{name:'曲目',interval:60}).meta.filePath,'/a.mp3')
}
async function searchTest(kind) {
  const info = () => ({key:null, list:[], limit:30})
  const state = {listInfos:{all:info(),wy:info(),kw:info()}, sources:['wy','kw','all'], maxPages:{}}
  const base = '@/store/search/' + kind
  let finish
  let offline = true
  const provider = {search: async (term,page) => {
    if (term === 'late') return new Promise(resolve => { finish = resolve })
    if (offline) throw Error('offline')
    return {list:[term + page], source:'wy', allPage:2, total:2, limit:1}
  }}
  const sdk = {wy:{musicSearch:provider,songList:provider},kw:{musicSearch:provider,songList:provider}}
  const api = load('core/search/' + kind,{
    [base+'/state']:{default:state},
    [base+'/action']:{default:{
      setSearchText(){},setSource(){},clearListInfo(){},
      setListInfo(result) { return Array.isArray(result) ? result.flatMap(x => x.list) : result.list },
    }},
    '@/utils/musicSdk':{default:sdk},
  })
  await assert.rejects(api.search('test',1,'all'),/providers failed/)
  offline = false
  assert.equal((await api.search('test',1,'all')).length,2)
  const old = api.search('late',1,'wy')
  assert.deepEqual(await api.search('new',1,'wy'),['new1'])
  finish({list:['late']})
  assert.deepEqual(await old,[])
  state.listInfos.wy.list = ['new1']
  offline = true
  await assert.rejects(api.search('new',2,'wy'),/offline/)
  offline = false
  assert.deepEqual(await api.search('new',2,'wy'),['new2'])
}
async function selectionTest() {
  let release
  let songs = []
  const played = []
  const service = load('Chengyin/playback',{
    '@/core/player/seek':{},
    '@/utils/tools':{toast(message){ throw Error(message) }},
    '@/config/constant':{LIST_IDS:{TEMP:'temp',DOWNLOAD:'download'}},
    '@/core/player/player':{playListById:async (_,id)=>played.push(id)},
    '@/core/list':{
      getListMusics:async()=>songs,
      setTempList:async(key,batch)=>{
        if (key === 'old') await new Promise(resolve=>{release=resolve})
        songs = batch
      },
    },
  })
  const first = service.playSelection('old','a',[{id:'a'}])
  await new Promise(resolve=>setImmediate(resolve))
  const second = service.playSelection('new','b',[{id:'b'}])
  release()
  await Promise.all([first,second])
  assert.deepEqual(played,['b'])
  assert.equal(songs[0].id,'b')
  const finish=()=>new Promise(res=>setImmediate(res))
  await service.playSelection('long','a',[{id:'a'}],async()=>[{id:'a'},{id:'c'}])
  await finish()
  assert.deepEqual(songs.map(it=>it.id),['a','c'])
  await service.playSelection('long','a',[{id:'a'}],()=>new Promise(resolve=>{release=resolve}))
  await service.editQueue(async()=>{songs=[]})
  release([{id:'a'},{id:'c'}])
  await finish()
  assert.deepEqual(songs,[])
}
async function seekTest() {
  const player = { isPlay:false, musicInfo:{id:'a'}, progress:{nowPlayTime:10} }
  const starts = []
  let line
  class Parser {
    constructor(callbacks) { this.callbacks=callbacks }
    setLyric() { this.callbacks.onSetLyric([0,35000,50000,80000].map(time=>({time,text:String(time)}))) }
    play(time) { starts.push(time) }
    pause() {}
  }
  const lyrics = load('plugins/lyric',{
    '@/Chengyin/logic':load('Chengyin/logic',{}),
    'lrc-file-parser':{default:Parser},
    react:{useState:()=>[null,value=>{line=value.line}], useEffect:fn=>fn()},
  })
  await lyrics.init()
  lyrics.setLyric('test')
  lyrics.useLrcPlay()
  const commands = []
  const seek = load('core/player/seek', {
    '@/plugins/lyric':lyrics,
    '@/store/player/state':{default:player},
    './session':{ playback:{seek:run=>run()} },
    './progress':{setNowPlayTime:value=>{player.progress.nowPlayTime=value}},
    '@/plugins/player/utils':{setCurrentTime:()=>new Promise((resolve,reject)=>commands.push({resolve,reject}))},
  })
  const late = seek.positionReader()
  assert.equal(seek.positionReader()(10),true)
  assert.equal(late(8),false)
  assert.equal(seek.positionReader()(0),false)
  const old = seek.positionReader()
  const beforeResume = seek.lyricPositionReader()
  const first = seek.seekTo(80)
  assert.equal(beforeResume(10),80)
  assert.equal(seek.lyricPositionReader()(10),80)
  assert.equal(player.progress.nowPlayTime,80)
  assert.equal(line,3)
  assert.deepEqual(starts,[])
  assert.equal(old(11),false)
  const during = seek.positionReader()
  assert.equal(during(12),false)
  commands[0].resolve()
  await first
  assert.equal(seek.lyricPositionReader()(10),80)
  assert.equal(during(13),false)
  assert.equal(seek.positionReader()(12),false)
  assert.equal(seek.positionReader()(81),true)
  const second = seek.seekTo(50)
  assert.equal(line,2)
  const last = seek.seekTo(0)
  assert.equal(line,0)
  commands[1].reject(Error('obsolete'))
  await second
  assert.equal(player.progress.nowPlayTime,0)
  commands[2].resolve()
  await last
  assert.equal(seek.positionReader()(0),true)
  const failed = seek.seekTo(35)
  commands[3].reject(Error('failed'))
  await assert.rejects(failed,/failed/)
  assert.equal(line,0)
  assert.deepEqual(starts,[])
  lyrics.syncLyricPosition(35,true)
  assert.deepEqual(starts,[35000])
  assert.equal(player.progress.nowPlayTime,0)
  const changed = seek.seekTo(42)
  seek.resetSeek()
  player.musicInfo.id='b'
  player.progress.nowPlayTime=2
  commands[4].reject(Error('changed'))
  await changed
  assert.equal(player.progress.nowPlayTime,2)
}
Promise.all([coverToneTest(),updatesTest(),libraryTest(),seekTest(),searchTest('music'),searchTest('songlist'),selectionTest()])
  .then(()=>console.log('Seek races, rollback, search offline, stale response, retry and queue ordering passed'))
  .catch(error=>{console.error(error);process.exitCode=1})
