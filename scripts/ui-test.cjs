const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')
const React = require('react')
const e = React.createElement
const props = {}
const native = {
  Platform: { OS: 'android' },
  Keyboard: { addListener: () => ({ remove() {} }) },
}
for (const name of ['View', 'Pressable', 'Switch', 'TextInput', 'Modal']) {
  native[name] = React.forwardRef((p, ref) => {
    props[name] = p
    return p.children ?? null
  })
}
// Exercise the installed RN renderer, replacing only its platform boundary.
const renderer = {}
const bridge = { ReactNativeViewConfigRegistry: {customBubblingEventTypes:{},customDirectEventTypes:{}},
  RCTEventEmitter: { register() {} },
  ReactFiberErrorDialog: { showErrorDialog() { return false } },
  UIManager: { setChildren() {}, manageChildren() {} },
}
const rendererFile = path.join(path.dirname(require.resolve('react-native/package.json')),
  'Libraries/Renderer/implementations/ReactNativeRenderer-prod.js')
new Function('exports', 'require', fs.readFileSync(rendererFile, 'utf8'))(renderer, name =>
  name.endsWith('PrivateInterface') ? bridge : name.endsWith('InitializeCore') ? {} : require(name))
const cache = new Map()
function load(base) {
  const file = ['.ts','.tsx','/index.ts','/index.tsx'].map(ext => base + ext).find(f => fs.existsSync(f))
  assert.ok(file, base)
  if (cache.has(file)) return cache.get(file)
  const result = {}
  cache.set(file,result)
  const code = ts.transpileModule(fs.readFileSync(file,'utf8'), {fileName:file,compilerOptions:{
    module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2022,
  }}).outputText
  new Function('exports','require',code)(result, id => id === 'react-native' ? native :
    id.startsWith('.') ? load(path.resolve(path.dirname(file),id)) : require(id))
  return result
}
const kit = load('src/Chengyin/gluestack')
const render = node => renderer.render(node, 1)
let calls = 0
render(e(kit.Button,{onPress:()=>calls++, accessibilityLabel:'喜欢'}))
props.Pressable.onPressIn({})
props.Pressable.onPress({})
props.Pressable.onPressOut({})
assert.equal(calls,1)
assert.equal(props.Pressable.accessibilityLabel,'喜欢')
render(e(kit.Button,{disabled:true}))
assert.equal(props.Pressable.disabled,true)
let checked = false
const toggle = () => render(e(kit.SwitchRoot,{value:checked,onValueChange:v=>{checked=v}}))
toggle()
props.Switch.onValueChange(true)
toggle()
assert.equal(props.Switch.value,true)
props.Switch.onValueChange(false)
toggle()
assert.equal(props.Switch.value,false)
let text = ''
render(e(kit.FieldInput,{secureTextEntry:true,editable:false,placeholder:'连接码',onChangeText:v=>{text=v}}))
assert.equal(props.TextInput.editable,false)
assert.equal(props.TextInput.secureTextEntry,true)
assert.equal(props.TextInput['aria-label'],'连接码')
render(e(kit.FieldInput,{onChangeText:v=>{text=v},onFocus:()=>calls++}))
props.TextInput.onFocus({})
props.TextInput.onChangeText('测试')
props.TextInput.onBlur({})
assert.equal(text,'测试')
assert.equal(calls,2)
render(e(kit.Surface,{visible:true,onRequestClose:()=>calls++,animationType:'fade'}))
assert.equal(props.Modal.visible,true)
props.Modal.onRequestClose()
assert.equal(calls,3)
const notification = load('src/Chengyin/gluestack/toast/Toast')
const useToast = notification.getToastHook(native.View)
let api
function Consumer() {
  api = useToast()
  return null
}
render(e(notification.ToastProvider, null, e(Consumer)))
const id = api.show({ duration:null, render: () => e(native.View, {testID:'visible'}) })
assert.equal(props.View.testID, 'visible')
assert.equal(api.isActive(id),true)
api.close(id)
render(e(notification.ToastProvider, null, e(Consumer)))
assert.equal(api.isActive(id),false)
render(null)
for (const p of Object.values(props)) {
  assert.ok(!Object.keys(p).some(k => k.startsWith('data-') || k === 'dataSet' || k === 'states'))
}
console.log('RN renderer: gluestack button, toggle, input, modal and toast passed')

// Re-render a thousand mounted rows with fresh handlers, as FlatList does on a track change.
let artworks = 0
const hidden = () => null
const mocks = {
  react:React, 'react/jsx-runtime':require('react/jsx-runtime'),
  'react-native':{...native,StyleSheet:{hairlineWidth:1}},
  '@/store/theme/hook':{useTheme:()=>({})},
  './Controls':{row:{},Label:hidden,Art:()=>{artworks++;return null}},
  './Glyph':{default:hidden}, './SongMenu':{default:hidden}, './design':{space:{sm:8}},
}
const rows = {}
const code = ts.transpileModule(fs.readFileSync('src/Chengyin/SongRow.tsx','utf8'), {
  fileName:'SongRow.tsx', compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022},
}).outputText
new Function('exports','require',code)(rows,id=>mocks[id])
const songs = Array.from({length:1000},(_,i)=>({id:String(i),source:'local',meta:{},name:String(i)}))
function showTrack(index) {
  render(e(React.Fragment,null,songs.map((item,i)=>e(rows.default,{key:item.id,item,active:index===i,playing:true,onPlay:()=>{}}))))
}
showTrack(0)
assert.equal(artworks,1000)
showTrack(999)
assert.equal(artworks,1002)
render(null)
console.log('1000 mounted song rows: 2 artwork renders on track change')

const bar = {}
const barCode = ts.transpileModule(fs.readFileSync('src/Chengyin/SeekBar.tsx','utf8'), {
  fileName:'SeekBar.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022},
}).outputText
let responder
const touchView = p => { if (p.onResponderGrant) responder = p; return p.children ?? null }
new Function('exports','require',barCode)(bar,id => id === './logic' ? load('src/Chengyin/logic') :
  id === 'react-native' ? {View:touchView} : mocks[id])
const commits = []
const previews = []
render(e(bar.default,{duration:240,position:10,dragging:false,preview:v=>previews.push(v),commit:v=>commits.push(v)}))
responder.onLayout({nativeEvent:{layout:{width:300}}})
const touch = locationX => ({nativeEvent:{locationX}})
responder.onResponderGrant(touch(225))
responder.onResponderRelease(touch(225))
assert.deepEqual(previews,[180])
assert.deepEqual(commits,[180])
responder.onResponderGrant(touch(220))
responder.onResponderMove(touch(45))
responder.onResponderRelease(touch(30))
responder.onResponderGrant(touch(10))
responder.onResponderTerminate()
assert.deepEqual(commits,[180,24])
assert.equal(previews.at(-1),null)
render(null)
console.log('SeekBar tap, drag and cancellation passed')

const dialogUI = {}
const dialogCode = ts.transpileModule(fs.readFileSync('src/Chengyin/ui.tsx','utf8'), {
  fileName:'ui.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022},
}).outputText
const dependencies = {
  ...mocks, './gluestack':kit, './library':{}, './Glyph':{default:hidden},
  './design':{radius:{modal:24},space:{page:20},neutral:()=> '#f2f3f5'},
  'react-native':{...native,Text:hidden,ActivityIndicator:hidden,StyleSheet:{create:v=>v},processColor:()=>0},
}
new Function('exports','require',dialogCode)(dialogUI,id=>dependencies[id])
let actions = 0
render(e(dialogUI.DialogButton,{label:'保存',primary:true,press:()=>actions++}))
props.Pressable.onPress({})
assert.equal(actions,1)
render(e(dialogUI.DialogButton,{label:'保存',busy:true,press:()=>actions++}))
assert.equal(props.Pressable.disabled,true)
render(e(dialogUI.ChoiceRow,{label:'标准',selected:true,press:()=>actions++}))
assert.equal(props.Pressable.accessibilityState.checked,true)
props.Pressable.onPress({})
assert.equal(actions,2)
render(null)
console.log('Dialog primary action, busy lock and selected radio passed')

const rowsWithSeparators = children => React.Children.toArray(dialogUI.SettingRows({children}).props.children)
const oneRow = e(React.Fragment,null,e(hidden),false,null)
const mixedRows = rowsWithSeparators([oneRow,false,e(hidden),null,e(hidden)])
assert.equal(mixedRows.length,3)
assert.deepEqual(mixedRows.map(r=>React.Children.count(React.Children.toArray(r.props.children))),[1,2,2])
assert.equal(rowsWithSeparators(null).length,0)
assert.equal(React.Children.toArray(rowsWithSeparators(oneRow)[0].props.children).length,1)
console.log('Settings separators: empty, single, conditional and grouped rows passed')

// Count actual renders of the lazy library across navigation and platform changes.
async function verifyRetainedLibrary() {
  const shell={}
  const Focus=React.createContext(true)
  let go, renders=0, platform='wy'
  const values={recent:[]}
  const children=({children})=>children
  const stubs={
    react:React,'react/jsx-runtime':require('react/jsx-runtime'),
    'react-native':{...native,BackHandler:{addEventListener:()=>({remove(){}})},FlatList:hidden},
    './LibraryFocus':{LibraryFocus:Focus},'./Entrance':{Page:children},
    './SongMenu':{SongMenuHost:children},'./design':{canvas:()=>'',space:{page:20}},
    './Controls':{ListStatus:hidden},'./notice':{useNotice:()=>hidden},
    './library':{useHistory:hidden,useLibraryValue:k=>k==='platform'?platform:values[k]},
    '@/store/list/hook':{useMyList:()=>[]},'@/store/theme/hook':{useTheme:()=>({})},
    '@/store/common/hook':{useStatusbarHeight:()=>0},'@/store/setting/state':{default:{setting:{}}},
    './BottomBar':{default:p=>{go=p.go;return null}},
    './Discover':{default:()=>{renders++;return null}},
  }
  const code=ts.transpileModule(fs.readFileSync('src/Chengyin/Shell.tsx','utf8'),{
    fileName:'Shell.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}
  }).outputText
  new Function('exports','require',code)(shell,id=>stubs[id]??{default:hidden})
  const flush=()=>new Promise(resolve=>setImmediate(resolve))
  render(e(shell.default))
  assert.equal(renders,0)
  go(2);await flush();await flush()
  assert.equal(renders,1)
  go(0);await flush();go(2);await flush()
  assert.equal(renders,1)
  go(0);platform='kg';render(e(shell.default));go(2);await flush()
  assert.equal(renders,2)
  render(null)
  console.log('Library stays mounted across tabs and resets on platform change')
}
verifyRetainedLibrary().catch(error=>{console.error(error);process.exitCode=1})
