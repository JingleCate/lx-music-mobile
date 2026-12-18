const ts = require('typescript')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const raw = process.argv[2] ? fs.readFileSync(process.argv[2],'utf8') : '/**\n * @name test\n * @version 1\n */'
const mocks = {}
const run = (path, select = s => s) => {
  const js = ts.transpileModule(select(fs.readFileSync('src/' + path + '.ts','utf8')), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const result = {}
  new Function('exports','require', js)(result, id => mocks[id] ?? {})
  return result
}
const diagnostics = mocks['@/Chengyin/trace'] = run('Chengyin/trace')
for (let i = 0; i < 45; i++) diagnostics.trace('请求', new Error('https://example.invalid/?token=private'))
assert.equal(diagnostics.events.length,40)
assert.ok(!diagnostics.events.join('').includes('private'))
global.state_event = new EventEmitter()
global.state_event.apiSourceUpdated = id => global.state_event.emit('apiSourceUpdated', id)
global.lx = { apiInitPromise: [Promise.resolve(true),true], qualityList: {} }
global.i18n = { t: k => k }
const setting = { 'common.apiSource': '' }
const state = { list: [] }
let listener, loaded, sent
mocks['@/store/setting/state'] = { default: { setting } }
mocks['./common'] = { updateSetting: patch => Object.assign(setting, patch) }
mocks['@/utils/data'] = run('utils/data', s => `
const storageDataPrefix = { userApi: 'test' }
const db = new Map()
const getData = async k => db.get(k)
const saveDataMultiple = async rows => rows.forEach(([k,v]) => db.set(k,v))
` + s.slice(s.indexOf('const userApiPrefix'),s.indexOf('const userApiPrefix')+s.slice(s.indexOf('const userApiPrefix')).indexOf('\n')) + '\n' + s.slice(s.indexOf('let userApis'),s.indexOf('export const removeUserApi =')))
mocks['@/store/userApi'] = { state, action: { addUserApi: item => state.list.push(item), setUserApiList: l => state.list = l, setStatus: (ok,msg) => state.status = {ok,msg} } }
mocks['@/utils/nativeModules/userApi'] = { onScriptAction: fn => { listener = fn }, loadScript: data => { loaded = data }, sendAction: (_, data) => { sent = data }, destroy() {} }
mocks['@/utils/tools'] = { tipDialog() {} }
mocks['react-native-background-timer'] = { default: { setTimeout, clearTimeout } }
const prompts = mocks['@/Chengyin/prompts'] = mocks['./prompts'] = run('Chengyin/prompts')
mocks['@/core/userApi'] = mocks['./userApi'] = run('core/userApi')
mocks['./player/requests'] = run('core/player/requests')
const api = mocks['@/core/apiSource'] = run('core/apiSource')
mocks['@/utils/fs'] = { readFile: async path => path ? fs.readFileSync(path, 'utf8') : raw }
const ui = run('Chengyin/sourceImport')
async function main() {
  await run('core/init/userApi/index').default(setting)
  if (process.argv[2]) await ui.handleImportLocalFile(process.argv[2])
  else await ui.handleImportScript('\ufeff  ' + raw)
  assert.equal(state.list.length, 1)
  assert.equal(loaded, undefined)
  assert.match(prompts.current().message,/网络/)
  prompts.current().finish(true)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(loaded.script, raw.trimStart())
  assert.equal(setting['common.apiSource'],loaded.id)
  const init = (id,sources) => listener({action:'init',data:{status:true,info:{id,sources}}})
  init('other', {})
  assert.equal(state.status.msg,'initing')
  init(loaded.id,{})
  assert.equal(await global.lx.apiInitPromise[0],false)
  api.setApiSource(loaded.id)
  await new Promise(resolve => setImmediate(resolve))
  init(loaded.id,{kw:{type:'music',actions:['musicUrl'],qualitys:['128k']}})
  assert.equal(await global.lx.apiInitPromise[0],true)
  const request = global.lx.apis.kw.getMusicUrl({id:'test'},'128k')
  assert.equal(sent.data.info.type,'128k')
  listener({action:'response',data:{requestKey:sent.requestKey,status:false,errorMessage:'mock offline'}})
  await assert.rejects(request.promise,/mock offline/)
  api.setApiSource('user_api_missing')
  assert.equal(await global.lx.apiInitPromise[0],false)
  assert.deepEqual(global.lx.apis,{})
  console.log('OK', loaded.name, loaded.version, 'import, consent, activation, stale event, invalid source, reload, request, offline, missing script')
}
main().catch(e => { console.error(e); process.exitCode = 1 })
