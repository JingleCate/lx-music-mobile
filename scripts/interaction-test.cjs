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
    '@/core/player/session':{}, '@/plugins/player/utils':{},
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
Promise.all([searchTest('music'),searchTest('songlist'),selectionTest()])
  .then(()=>console.log('Search offline, stale response, retry and queue ordering passed'))
  .catch(error=>{console.error(error);process.exitCode=1})
