const fs=require('node:fs')
const assert=require('node:assert/strict')
const ts=require('typescript')
const source=fs.readFileSync('src/Chengyin/useDismiss.ts','utf8')
const hooks={}
const Pan=()=>{
  const handlers={}
  for(const name of ['maxPointers','activeOffsetY','failOffsetX','onStart','onUpdate','onEnd']){
    handlers[name]=value=>{handlers[name+'Value']=value;return handlers}
  }
  return handlers
}
const noop=()=>{}
const modules={
  react:{useCallback:f=>f,useEffect:f=>f(),useLayoutEffect:f=>f(),useMemo:f=>f()},
  'react-native':{BackHandler:{addEventListener:()=>({remove:noop})}},
  'react-native-gesture-handler':{Gesture:{Pan}},
  'react-native-reanimated':{
    useSharedValue:value=>({value}),useAnimatedStyle:f=>f,useAnimatedScrollHandler:f=>f,
    Easing:{bezier:noop,out:noop},cancelAnimation:noop,runOnJS:f=>f,
    withTiming:(v,config,done)=>{done?.(true);return v},
    interpolate:(x,input,output)=>output[input.indexOf(x)]
  },
  './design':{control:{cover:42,ring:50,inset:16}},
  './motionSpec':{transitions:{playerClose:{duration:360},playerOpen:{duration:410}}},
  '@/navigation':{}
}
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
new Function('exports','require',js)(hooks,name=>modules[name])
for(const motion of [true,false]){
  let closed=0
  const f=hooks.useDismiss('',motion,()=>closed++,true,{width:360,height:800,destination:650,centerY:300,diameter:150,miniHeight:64})
  const drag=(translationY,velocityY,success=true)=>{
    const g=f.gestures.deck
    g.onStartValue()
    g.onUpdateValue({translationY})
    assert.equal(f.sheet().transform[0].translateY,motion?translationY:0)
    g.onEndValue({translationY,velocityY},success)
  }
  drag(65,0)
  assert.equal(f.sheet().transform[0].translateY,0)
  drag(325,1300,false)
  assert.equal(closed,0)
  drag(65,1200)
  assert.equal(closed,1)
  if(motion)assert.deepEqual(f.artwork().transform,[{translateX:-139},{translateY:-268},{scale:42/150}])
  f.close()
  assert.equal(closed,1)
}
console.log('Player drag reversal, velocity, cancellation, cover endpoint and reduced motion passed')
