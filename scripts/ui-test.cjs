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
