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
}
async function seekTest() {
  const player = { musicInfo:{id:'a'}, progress:{nowPlayTime:10} }
  const commands = []
  const seek = load('core/player/seek', {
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
  const first = seek.seekTo(80)
  assert.equal(player.progress.nowPlayTime,80)
  assert.equal(old(11),false)
  const during = seek.positionReader()
  assert.equal(during(12),false)
  commands[0].resolve()
  await first
  assert.equal(during(13),false)
  assert.equal(seek.positionReader()(12),false)
  assert.equal(seek.positionReader()(81),true)
  const second = seek.seekTo(50)
  const last = seek.seekTo(0)
  commands[1].reject(Error('obsolete'))
  await second
  assert.equal(player.progress.nowPlayTime,0)
  commands[2].resolve()
  await last
  assert.equal(seek.positionReader()(0),true)
  const failed = seek.seekTo(35)
  commands[3].reject(Error('failed'))
  await assert.rejects(failed,/failed/)
  assert.equal(player.progress.nowPlayTime,0)
  const changed = seek.seekTo(42)
  seek.resetSeek()
  player.musicInfo.id='b'
  player.progress.nowPlayTime=2
  commands[4].reject(Error('changed'))
  await changed
  assert.equal(player.progress.nowPlayTime,2)
}
Promise.all([libraryTest(),seekTest(),searchTest('music'),searchTest('songlist'),selectionTest()])
  .then(()=>console.log('Seek races, rollback, search offline, stale response, retry and queue ordering passed'))
  .catch(error=>{console.error(error);process.exitCode=1})
