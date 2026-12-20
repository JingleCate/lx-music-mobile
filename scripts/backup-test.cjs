const ts=require('typescript')
const fs=require('fs')
const assert=require('node:assert/strict')
function load(path,mocks){
 const result=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021}})
 const exports={}
 new Function('exports','require',result.outputText)(exports,name=>{
  if(!mocks[name])throw Error(name)
  return mocks[name]
 })
 return exports
}
const validator=load('src/Chengyin/backup.ts',{})
const disk=new Map()
const messages=[]
global.i18n={t:key=>key}
const song={id:'local',source:'local',meta:{},name:'one'}
let data={defaultList:[song],loveList:[song],userList:[]}
let file
let fail=false
let destination=null,archive=null,cleanup=0,copies=0
let model={recent:[],pinned:[],order:[],grid:true,motion:true,tint:true,platform:'wy',saved:[{source:'wy',id:'1',name:'Test'}]}
const api=load('src/Chengyin/backupActions.ts',{
 'react-native':{NativeModules:{UtilsModule:{createPlaylistDocument:async()=>destination}}},
 'react-native-fs':{CachesDirectoryPath:'cache',unlink:async()=>{cleanup++},copyFile:async(path,uri)=>{
   assert.equal(path,'cache/chengyin-export.lxmc')
   assert.equal(uri,'content://test/file')
   copies++
   if(fail)throw Error('full')
 }},
 './library':{readLibrary:async()=>model,platforms:[['wy']],saveLibrary:async fn=>{model={...model,...fn()}}},
 './prompts':{confirmDialog:async()=>true},
 '@/Chengyin/backup':validator,
 '@/config/constant':{LIST_IDS:{DEFAULT:'default',LOVE:'love'}},
 '@/utils/fs':{privateStorageDirectoryPath:'private',readFile:async p=>disk.get(p),existsFile:async p=>disk.has(p),writeFile:async(p,s)=>disk.set(p,fail?'broken':s)},
 '@/store/list/state':{default:{defaultList:{id:'default',name:'default'},loveList:{id:'love',name:'love'},userList:[]}},
 '@/core/list':{getListMusics:async id=>data[id+'List'],overwriteListFull:async d=>{data=d}},
 '@/utils':{filterMusicList:l=>l,fixNewMusicInfoQuality:m=>m},
 '@/utils/log':{log:{error:()=>{}}},
 '@/utils/tools':{handleReadFile:async()=>file,confirmDialog:async()=>true,toast:s=>messages.push(s),handleSaveFile:async(path,value)=>{archive=value}}
})
const flush=()=>new Promise(resolve=>setImmediate(resolve))
;(async()=>{
 file={type:'playList_v2',data:[{id:'love',name:'love',list:[]}]}
 api.handleImportList('file');await flush()
 assert.equal(data.loveList.length,0)
 assert.equal(disk.size,1)
 assert.equal((await api.snapshotInfo()).tracks,1)
 await api.restoreSnapshot()
 assert.deepEqual(data.loveList,[song])
 await api.restoreSnapshot()
 assert.equal(data.loveList.length,0)
 fail=true
 file.data[0].list=[song]
 api.handleImportList('file');await flush()
 assert.equal(data.loveList.length,0)
 assert.match(messages.at(-1),/error/)
 fail=false
 await api.restoreSnapshot()
 assert.deepEqual(data.loveList,[song])
 const before=messages.length
 await api.handleExportList()
 assert.equal(messages.length,before)
 assert.equal(copies,0)
 destination='content://test/file'
 fail=true
 await api.handleExportList()
 assert.match(messages.at(-1),/导出失败/)
 fail=false
 await api.handleExportList()
 assert.equal(archive.type,'playList_v2')
 assert.deepEqual(archive.data[0].list,[])
 assert.deepEqual(archive.data[1].list,[song])
 assert.equal(copies,2)
 assert.equal(cleanup,3)
 assert.equal(messages.at(-1),'歌单已导出')
 await api.handleExportList(true)
 file=archive
 model={...model,saved:[],motion:false}
 data.loveList=[]
 await api.handleImportList('file','saved')
 assert.equal(model.saved.length,1)
 assert.equal(model.motion,false)
 assert.deepEqual(data.loveList,[])
 await api.handleImportList('file')
 assert.equal(model.motion,true)
 assert.deepEqual(data.loveList,[song])
 assert.deepEqual(data.defaultList,[])
 console.log('Backup restore, undo, interrupted write and export failure passed')
})()
