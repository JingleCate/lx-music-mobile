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
  './Glyph':{default:hidden}, './SongMenu':{default:hidden}, './design':{space:{sm:8},textSize:{song:16}},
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

{
  let motion=true, loops=0
  const labels=[]
  const queueRows={}
  const animated={
    View:hidden,Value:class { interpolate(){return 1} setValue(){} },
    timing:(_,options)=>{assert.equal(options.useNativeDriver,true);assert.equal(options.isInteraction,false)},
    loop:()=>({start(){loops++},stop(){loops--}})
  }
  new Function('exports','require',code)(queueRows,id=>({
    ...mocks,
    './library':{useLibraryValue:()=>motion},
    'react-native':{...native,Animated:animated,Easing:{linear:x=>x}},
    './Controls':{row:{},Label:({children})=>{labels.push(children);return null},Art:hidden},
  })[id])
  const item={id:'1',source:'wy',name:'测试曲目',singer:'歌手',interval:'04:40',meta:{albumName:'专辑',qualitys:[{type:'320k'}]}}
  const queueRow=(active,playing,compact)=>render(e(queueRows.default,{item,queue:true,active,playing,compact}))
  queueRow(true,true,true)
  assert.deepEqual(labels,['测试曲目','歌手'])
  queueRow(true,true,false)
  assert.equal(loops,1)
  queueRow(true,false,true)
  queueRow(false,true,false)
  assert.equal(loops,0)
  assert.deepEqual(labels.slice(-2),['测试曲目','歌手'])
  motion=false
  queueRow(true,true,false)
  render(null)
  assert.equal(loops,0)
  console.log('Two-line queue rows, playback changes and reduced motion passed')
}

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
  ...mocks, './gluestack':kit, './library':{useLibraryValue:()=>false}, './Glyph':{default:hidden},
  './design':{radius:{modal:24},space:{page:20},neutral:()=> '#f2f3f5'},
  'react-native':{...native,Animated:{View:native.View,Value:class {setValue(){} interpolate(){return 0}}},Text:hidden,ActivityIndicator:hidden,StyleSheet:{create:v=>v},processColor:()=>0},
}
new Function('exports','require',dialogCode)(dialogUI,id=>dependencies[id])
let switched=false
render(e(dialogUI.Toggle,{label:'设备同步',value:false,onChange:value=>{switched=value}}))
assert.equal(props.Pressable.accessibilityRole,'switch')
assert.equal(props.Pressable.accessibilityState.checked,false)
props.Pressable.onPress({})
assert.equal(switched,true)
render(e(dialogUI.Toggle,{label:'设备同步',value:true,disabled:true,onChange:()=>{}}))
assert.equal(props.Pressable.accessibilityState.checked,true)
assert.equal(props.Pressable.disabled,true)
render(null)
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

// Exercise the actual Player tree. Progress updates should stay inside Timeline.
{
  let tick,deck=0,position=-1,mode='listLoop',control,notice
  const player={}
  const Value=class {interpolate(){return 0} setValue(){}}
  const Animated={Value,createAnimatedComponent:v=>v,add:()=>new Value(),View:native.View,ScrollView:native.View,event:()=>hidden,
    subtract:hidden,multiply:hidden,timing:()=>({start(){},stop(){}})}
  const imports={
    ...mocks,
    'react-native':{...native,Pressable:hidden,Animated,requireNativeComponent:()=>hidden,
      Easing:{inOut:hidden},AppState:{currentState:'active',addEventListener:()=>({remove(){}})},
      useWindowDimensions:()=>({width:320,height:640})},
    './Controls':{row:{},Art:hidden,Label:hidden,Sleep:hidden,Action:p=>{if(p.title.startsWith("播放模式"))control=p;return null}},
    './Surface':{Flow:hidden,NavigationFade:hidden,Reflection:hidden,GraphiteDeck:hidden},
    './Tonearm':{default:()=>{deck++;return null}},
    './SeekBar':{default:p=>{position=p.position;return null}},
    './design':{control:{hit:44,cover:42,inset:16,ring:50}},
    './BottomBar':{miniHeight:64},'./logic':{lyricIndex:()=>-1},
    './useDismiss':{useDismiss:()=>({gestures:{}})},
    'react-native-gesture-handler':{GestureDetector:native.View},
    'react-native-reanimated':{default:Animated},
    './coverTone':{useCoverTone:hidden},'./usePlaying':{usePlaying:()=>false},
    './library':{useLibraryValue:()=>false},'./notice':{useNotice:()=>text=>{notice=text}},
    '@/store/common/hook':{useStatusbarHeight:()=>24},
    '@/store/setting/state':{default:{get setting(){return {'player.togglePlayMethod':mode}}}},
    '@/core/common':{updateSetting:patch=>{mode=patch['player.togglePlayMethod']}},
    '@/store/setting/hook':{useSettingValue:()=>mode},'./playMode':load('src/Chengyin/playMode'),
    '@/core/list':{getListMusics:async()=>[]},
    '@/store/player/hook':{useStatusText:()=>'',usePlayerTrackId:()=>'track',usePlayerMusicInfo:()=>({id:'track'}),
      useProgress:()=>{const [now,set]=React.useState(0);tick=set;return {nowPlayTime:now,maxPlayTime:180}}},
    'react-native-pager-view':{default:native.View},
  }
  const timeline={}
  const compiledTimeline=ts.transpileModule(fs.readFileSync('src/Chengyin/Timeline.tsx','utf8'),{
    fileName:'Timeline.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}
  }).outputText
  new Function('exports','require',compiledTimeline)(timeline,id=>imports[id]??{default:hidden})
  imports['./Timeline']=timeline
  const script=ts.transpileModule(fs.readFileSync('src/Chengyin/Player.tsx','utf8'),{
    fileName:'Player.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}
  }).outputText
  const events=global.app_event
  global.app_event={on(){},off(){}}
  try{
    new Function('exports','require',script)(player,id=>imports[id]??{default:hidden})
    render(e(player.default,{componentId:''}))
    assert.equal(deck,1)
    for(let i=1;i<=120;i++)tick(i)
    assert.equal(position,120)
    assert.equal(deck,1)
    console.log('120 progress updates: zero additional tonearm renders')
    for(const [value,icon,label] of [['random','shuffle','随机播放'],['singleLoop','repeat-one','单曲循环'],['listLoop','repeat','列表循环']]){
      control.press()
      render(e(player.default,{componentId:''}))
      assert.equal(mode,value)
      assert.equal(notice,label)
      assert.equal(control.icon,icon)
      assert.ok(!control.active)
      assert.equal(control.title,'播放模式，'+label)
    }
    const press=control.press
    for(const expected of ['随机播放','单曲循环','列表循环']){
      press()
      assert.equal(notice,expected)
    }
    console.log('Playback modes: icons, complete notices and rapid taps passed')
  }finally{render(null);global.app_event=events}
}

// Count actual renders of the lazy library across navigation and platform changes.
async function verifyRetainedLibrary() {
  const shell={}
  const Focus=React.createContext(true)
  const scene={}
  const pending=new Set()
  const Animated={
    View:native.View,
    Value:class {constructor(n){this.n=n} setValue(n){this.n=n}},
    timing:(value,opts)=>{
      assert.equal(opts.useNativeDriver,true)
      let done
      return {
        start(cb){done=()=>{value.setValue(opts.toValue);cb({finished:true})};pending.add(done)},
        stop(){pending.delete(done)},
      }
    },
  }
  const entrance=ts.transpileModule(fs.readFileSync('src/Chengyin/Entrance.tsx','utf8'),{
    fileName:'Entrance.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}
  }).outputText
  let motion=true
  new Function('exports','require',entrance)(scene,id=>({
    react:React,'react/jsx-runtime':require('react/jsx-runtime'),'react-native':{Animated,View:native.View},
    './library':{useLibraryValue:()=>motion},'./motionSpec':{transitions:{enter:{},exit:{}}}
  })[id])
  {
  const cover={}
  const code=ts.transpileModule(fs.readFileSync('src/Chengyin/CoverTransition.tsx','utf8'),{
    fileName:'CoverTransition.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}
  }).outputText
  function interpolate({inputRange:xs,outputRange:ys}){
    return {get n(){
      const x=Math.max(xs[0],Math.min(xs.at(-1),this.input.n))
      const k=Math.max(1,xs.findIndex(v=>v>=x))
      return ys[k-1]+(ys[k]-ys[k-1])*(x-xs[k-1])/(xs[k]-xs[k-1])
    },input:this}
  }
  Animated.Value.prototype.interpolate=interpolate
  Animated.add=(a,b)=>({get n(){return a.n+b.n},interpolate})
  Animated.multiply=(a,b)=>({get n(){return a.n*b.n}})
  let artworkReady
  new Function('exports','require',code)(cover,id=>({
    react:React,'react/jsx-runtime':require('react/jsx-runtime'),
    'react-native':{Animated,View:native.View,useWindowDimensions:()=>({width:320,height:640})},
    './Controls':{Art:p=>{artworkReady=p.onReady;return null}},'@/store/common/hook':{useStatusbarHeight:()=>22},
    './library':{useLibraryValue:()=>motion},'./motionSpec':{transitions:{axis:{}}}
  })[id])
  let transfer,opens=0,late,routeRenders=0
  function Route({detail,active=true}){
    routeRenders++
    transfer=cover.useCoverTransition(detail,active)
    return transfer.overlay??null
  }
  const route=(detail,active)=>render(e(Route,{detail,active}))
  route(false)
  // Window insets are shared by the overlay and the thumbnail, including in
  // split screen. Their difference is the only valid overlay-local origin.
  transfer.host.current={measureInWindow:cb=>cb(8,-22,320,560)}
  transfer.capture({measureInWindow:cb=>{late=cb}},'cover',()=>opens++)
  route(false,false)
  late(20,120,128,128)
  assert.equal(opens,0)
  route(false)
  let measures=0
  const thumbnail={measureInWindow:cb=>{measures++;cb(20,120,128,128)}}
  transfer.capture(thumbnail,'cover')
  assert.equal(opens,0)
  const open=()=>transfer.capture(thumbnail,'cover',()=>opens++)
  open()
  assert.equal(opens,1)
  assert.equal(measures,1)
  route(true)
  assert.equal(pending.size,1)
  assert.equal(transfer.thumbnail,'cover')
  assert.equal(transfer.overlay.props.frame.x,12)
  assert.equal(transfer.overlay.props.frame.y,142)
  assert.equal(transfer.overlay.props.frame.y-22,120)
  const clock=transfer.overlay.props.progress
  for(let i=0;i<=100;i++){
    clock.setValue(i/100)
    assert.ok(Math.max(transfer.home.n,transfer.reveal.n)>0.60)
    assert.equal(transfer.hero.n,1)
  }
  clock.setValue(0.5)
  artworkReady()
  assert.equal(transfer.hero.n,0)
  clock.setValue(1)
  assert.equal(transfer.hero.n,1)
  assert.equal(transfer.reveal.n,1)
  route(false)
  route(false)
  assert.equal(transfer.shared,true)
  assert.ok(transfer.home.n>=0.6)
  const previousRenders=routeRenders
  assert.equal(pending.size,1)
  for(const finish of [...pending])finish()
  pending.clear()
  assert.equal(routeRenders,previousRenders)
  route(false)
  assert.equal(transfer.shared,false)
  transfer.host.current={measureInWindow:cb=>cb(0,0,320,560)}
  open()
  route(true)
  assert.notEqual(transfer.overlay.props.progress,clock)
  assert.equal(transfer.overlay.props.progress.n,0)
  assert.equal(transfer.overlay.props.frame.y,120)
  transfer.trackScroll(190)
  route(false)
  assert.equal(transfer.shared,false)
  assert.equal(pending.size,0)
  motion=false
  open()
  route(true)
  assert.equal(opens,3)
  assert.equal(pending.size,0)
  assert.equal(transfer.overlay.props.frame,undefined)
  render(null)
  motion=true
  console.log('Cover measurement cancellation, reversal and reduced motion passed')
  }
  let mounts=0
  function Probe(){
    React.useLayoutEffect(()=>{mounts++;return ()=>{mounts--}},[])
    return null
  }
  const switchScene=active=>render(e(scene.TabScene,{active},e(Probe)))
  switchScene(true)
  switchScene(false)
  assert.equal(mounts,1)
  switchScene(true)
  for(const finish of [...pending])finish()
  assert.equal(mounts,1)
  switchScene(false)
  for(const finish of [...pending])finish()
  assert.equal(mounts,0)
  motion=false
  switchScene(true)
  switchScene(false)
  assert.equal(mounts,0)
  render(null)
  let viewport
  function ScrollProbe(){
    viewport=React.useRef(0)
    return null
  }
  const navigate=(active,nested)=>render(e(scene.TabScene,{active,keep:true},
    e(scene.RetainedPage,{hidden:nested},e(ScrollProbe)),nested?e(Probe):null))
  navigate(false,false)
  assert.equal(viewport,undefined)
  navigate(true,false)
  viewport.current=812
  navigate(true,true)
  navigate(false,true)
  navigate(true,true)
  navigate(true,false)
  assert.equal(viewport.current,812)
  render(null)
  console.log('Visited tabs and parent scroll instances survive nested navigation')
  console.log('Tab fade, interruption, cleanup and reduced motion passed')
  let go, expand, dismiss, renders=0, shellReads=0, platform='wy'
  const values={recent:[]}
  const children=({children})=>children
  const stubs={
    react:React,'react/jsx-runtime':require('react/jsx-runtime'),
    'react-native':{...native,BackHandler:{addEventListener:()=>({remove(){}})},FlatList:hidden},
    './LibraryFocus':{LibraryFocus:Focus},'./CoverTransition':{useCoverTransition:()=>({})},'./Entrance':{RetainedPage:children,Page:children,TabScene:scene.TabScene},
    './SongMenu':{SongMenuHost:children},'./design':{canvas:()=>'',space:{page:20}},
    './Controls':{ListStatus:hidden},'./notice':{useNotice:()=>hidden},
    './library':{useHistory:hidden,useLibraryValue:k=>k==='platform'?platform:values[k]},
    '@/store/list/hook':{useMyList:()=>{shellReads++;return []}},'@/store/theme/hook':{useTheme:()=>({})},
    '@/store/common/hook':{useStatusbarHeight:()=>0},'@/store/setting/state':{default:{setting:{}}},
    './BottomBar':{default:p=>{go=p.go;expand=p.openPlayer;return null}},
    './Player':{default:p=>{dismiss=p.dismiss;return null}},
    './Discover':{default:()=>{renders++;return null}},
  }
  const code=ts.transpileModule(fs.readFileSync('src/Chengyin/Shell.tsx','utf8'),{
    fileName:'Shell.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}
  }).outputText
  new Function('exports','require',code)(shell,id=>stubs[id]??{default:hidden})
  const flush=()=>new Promise(resolve=>setImmediate(resolve))
  render(e(shell.default))
  assert.equal(renders,0)
  const before=shellReads
  expand();await flush();await flush()
  dismiss();await flush()
  assert.equal(shellReads,before)
  console.log('Mini player open and close leave the tab shell untouched')
  go(2);await flush();await flush()
  assert.equal(renders,1)
  go(0);await flush();go(2);await flush()
  assert.equal(renders,1)
  go(0);platform='kg';render(e(shell.default));go(2);await flush()
  assert.equal(renders,2)
  render(null)
  console.log('Library stays mounted across tabs and resets on platform change')
}
async function verifyLibraryDetail(){
  let all, allMounts=0
  let home, detail, opens=0, mounts=0, pop, failOnce=true, homeReads=0
  const calls=[]
  const flush=async()=>{for(let i=0;i<4;i++)await new Promise(resolve=>setImmediate(resolve))}
  const children=({children})=>children
  const handlers=new Set()
  const back=()=>[...handlers].reverse().some(fn=>fn())
  const sub={addEventListener:(event,fn)=>{
    if(event==="hardwareBackPress")handlers.add(fn)
    return {remove(){handlers.delete(fn)}}
  }}
  const list=p=>{
    const chartHome=!!p.onViewableItemsChanged
    const expanded=!chartHome && !p.data.length && !!p.ListHeaderComponent
    React.useLayoutEffect(()=>{if(chartHome)mounts++;if(expanded)allMounts++},[])
    if(expanded){all=p;return null}
    if(chartHome){
      home=p
      return p.data.length?p.renderItem({index:0,item:p.data[0]}):null
    }
    detail=p
    return null
  }
  const imports={
    ...mocks,
    'react-native-svg':{default:hidden,LinearGradient:hidden,Stop:hidden,Rect:hidden,Defs:hidden},
    'react-native':{...native,Animated:{View:native.View},ActivityIndicator:hidden,FlatList:list,useWindowDimensions:()=>({width:360,height:780,fontScale:1}),
      BackHandler:sub,AppState:sub,NativeModules:{}},
    './coverTone':{useCoverTone:()=>undefined},'./LibraryFocus':{LibraryFocus:React.createContext(true)},
    './CoverTransition':{useCoverTransition:()=>({})},'./Entrance':{RetainedPage:children,Page:children},'./Motion':{Pulse:children},'./Surface':{Wash:hidden},
    './gluestack':{Button:p=>{opens++;pop=p.onPress;return null}},
    './Controls':{...mocks['./Controls'],ArtworkRevision:React.createContext(0),Action:hidden,ListStatus:hidden},
    './design':{panel:()=>({}),space:{page:20},textSize:{title:28,hero:26},dockOverlap:8},
    './catalog':load('src/Chengyin/catalog'),'./logic':load('src/Chengyin/logic'),
    './library':{useLibraryValue:k=>k==='platform'?'wy':undefined,platforms:[]},
    './notice':{useNotice:()=>hidden},'./usePlaying':{usePlaying:()=>false},
    '@/store/common/hook':{useStatusbarHeight:()=>24},'@/store/player/hook':{usePlayerTrackId:()=>null},
    '@/core/songlist':{getSortList:()=>[{id:1}],getList:async()=>({list:Array.from({length:8},(_,i)=>({name:'list',id:String(i)}))}),getListDetail:async()=>({total:1,list:[{id:'a',meta:{}}]})},
    '@/core/leaderboard':{getBoardsList:async()=>{homeReads++;return Array.from({length:14},(_,i)=>({name:'Test',id:'wy__'+(i+1)}))},
      getListDetail:async(id,page)=>{
        calls.push(page)
        if(page===2 && failOnce){failOnce=false;throw Error('offline')}
        return {total:3,maxPage:3,limit:1,list:[{id:String(page),meta:{}}]}
      }},
  }
  function component(name){
    const mod={}
    const code=ts.transpileModule(fs.readFileSync('src/Chengyin/'+name+'.tsx','utf8'),{
      fileName:name+'.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}
    }).outputText
    new Function('exports','require',code)(mod,id=>imports[id]??{default:hidden})
    return mod
  }
  imports['./CoverTransition'].heroHeight=component('CoverTransition').heroHeight
  assert.equal(imports['./CoverTransition'].heroHeight(360,780),317)
  imports['./Collection']=component('Collection')
  const Discover=component('Discover').default
  try{
    render(e(Discover));await flush()
    assert.equal(home.data.length,10)
    assert.ok(opens)
    pop();await flush()
    assert.equal(detail.data.length,2)
    const next=detail.onEndReached
    next();next();await flush()
    assert.deepEqual(calls,[1,2])
    assert.equal(detail.data.length,2)
    assert.equal(detail.onEndReached,undefined)
    detail.ListFooterComponent.props.onPress();await flush()
    detail.onEndReached();await flush()
    assert.deepEqual(calls,[1,2,2,3])
    assert.equal(detail.data.length,4)
    assert.equal(detail.onEndReached,undefined)
    assert.equal(back(),true);await flush()
    assert.deepEqual(calls,[1,2,2,3])
    assert.equal(mounts,1)
    assert.equal(homeReads,1)
    const buttons=node=>React.Children.toArray(node).flatMap(child=>!React.isValidElement(child)?[]:
      child.type===imports['./gluestack'].Button?[child.props]:buttons(child.props.children))
    buttons(home.ListHeaderComponent)[0].onPress();await flush()
    assert.ok(all)
    buttons(all.ListHeaderComponent)[7].onPress();await flush()
    assert.equal(back(),true);await flush()
    assert.equal(allMounts,1)
    buttons(all.ListHeaderComponent)[0].onPress();await flush()
    assert.equal(back(),true);await flush()
    assert.equal(back(),true);await flush()
    assert.equal(back(),false)
    assert.equal(mounts,1)
    assert.equal(homeReads,1)
    assert.equal(home.data.length,10)
    assert.equal(home.initialNumToRender,10)
    assert.equal(home.removeClippedSubviews,false)
    assert.equal(home.data[9].id,'wy__10')
    const initialHome=home
    const expose=i=>home.onViewableItemsChanged({viewableItems:[{item:home.data[i]}]})
    const readsBefore=calls.length
    expose(0)
    await flush()
    expose(9)
    await new Promise(resolve=>setTimeout(resolve,200))
    assert.equal(calls.length,readsBefore+1)
    for(let i=0;i<10;i++){expose(0);expose(9)}
    await new Promise(resolve=>setTimeout(resolve,200))
    assert.equal(calls.length,readsBefore+1)
    assert.equal(home,initialHome)
    console.log('Ten retained boards, uninterrupted first read and stable header on repeated scrolling passed')
    console.log('Library detail, pagination, failure recovery and end of list passed')
  } finally {render(null);await flush()}
}
async function verifyPlayerSelectors(){
  const before=global.state_event
  const events=global.state_event=new (require('node:events').EventEmitter)()
  const state={musicInfo:{id:'a'},playInfo:{playerListId:'first'}}
  const hooks={}
  const source=ts.transpileModule(fs.readFileSync('src/store/player/hook.ts','utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText
  new Function('exports','require',source)(hooks,id=>id==='react'?React:{default:state})
  const renders=[]
  function ListSelection(){
    renders.push([hooks.usePlayerListId(),hooks.usePlayerTrackId()])
    return null
  }
  const flush=()=>new Promise(resolve=>setImmediate(resolve))
  try{
    render(e(ListSelection));await flush()
    state.musicInfo.pic='new'
    events.emit('playerMusicInfoChanged',state.musicInfo)
    state.playInfo.playIndex=2
    events.emit('playInfoChanged',state.playInfo)
    await flush()
    assert.equal(renders.length,1)
    state.musicInfo.id='b'
    events.emit('playerMusicInfoChanged',state.musicInfo)
    await flush()
    state.playInfo.playerListId='second'
    events.emit('playInfoChanged',state.playInfo)
    await flush()
    assert.deepEqual(renders,[['first','a'],['first','b'],['second','b']])
    console.log('Player selectors skip artwork and index updates, retain song and list changes')
  }finally{render(null);await flush();global.state_event=before}
}
async function verifySongMenu(){
  const flush=async()=>{for(let i=0;i<3;i++)await new Promise(resolve=>setImmediate(resolve))}
  const menu={},buttons=new Map(),deleted=[],added=[]
  const track=songs[4]
  const data={love:[],first:[track],second:[]}
  const previous=global.app_event
  global.app_event=new (require('node:events').EventEmitter)()
  const wrap=p=>p.children
  const imports={...mocks,'react-native':{...native,ScrollView:wrap},'./Entrance':{Page:wrap},
    './ui':{Sheet:wrap,Dialog:wrap,SheetDismiss:React.createContext(null),
      DialogButton:p=>{buttons.set(p.label,{onPress:p.press});return null}},
    './gluestack':{Button:p=>{
      const label=p.accessibilityLabel??p.children[1].props.children.props.children
      buttons.set(label,p)
      return null
    }},
    './notice':{useNotice:()=>hidden},'@/store/setting/hook':{useSettingValue:()=>0},
    '@/store/list/hook':{useMyList:()=>Object.keys(data).map(id=>({id,name:id}))},
    '@/core/list':{getListMusics:async id=>data[id],removeListMusics:async(id,ids)=>deleted.push([id,ids]),
      addListMusics:async(id,tracks)=>added.push([id,tracks])}}
  const source=ts.transpileModule(fs.readFileSync('src/Chengyin/SongMenu.tsx','utf8'),{
    fileName:'SongMenu.tsx',compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}
  }).outputText
  new Function('exports','require',source)(menu,id=>imports[id])
  const press=async label=>{buttons.get(label).onPress({stopPropagation(){}});await flush()}
  try{
    render(e(menu.SongMenuHost,null,e(menu.default,{song:track,listId:'first'})))
    await press('歌曲更多操作')
    await press('加入歌单')
    assert.equal(buttons.get('first').accessibilityState.selected,true)
    assert.equal(buttons.get('first').disabled,true)
    assert.equal(buttons.get('second').disabled,false)
    await press('second')
    assert.deepEqual(added,[['second',[track]]])
    await press('歌曲更多操作')
    await press('从此歌单移除')
    await press('取消')
    assert.equal(deleted.length,0)
    await press('从此歌单移除')
    await press('移除')
    assert.deepEqual(deleted,[['first',[track.id]]])
    buttons.clear()
    render(e(menu.SongMenuHost,null,e(menu.default,{song:track})))
    await press('歌曲更多操作')
    assert.equal(buttons.has('从此歌单移除'),false)
    console.log('Playlist membership, add, cancel and scoped removal passed')
  }finally{render(null);await flush();global.app_event=previous}
}
verifyRetainedLibrary().then(verifyLibraryDetail).then(verifySongMenu).then(verifyPlayerSelectors).catch(error=>{console.error(error);process.exitCode=1})
