const ts = require('typescript')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const state = { isInitialized: false, isIniting: false }
global.lx = { playerStatus: state }
let setups = 0
let config = 0
const mocks = {
  '@/Chengyin/trace': { trace() {} },
  'react-native-track-player': { default: {
    async setupPlayer(options) {
      assert.equal(options.maxCacheSize, 512 * 1024)
      setups++
      if (setups === 1) throw Error('setup')
    },
  } },
  './utils': {
    async migratePlayerCache() {},
    async updateOptions() {},
    async setVolume() { if (++config === 1) throw Error('volume') },
    async setPlaybackRate() {},
  },
}
const js = ts.transpileModule(fs.readFileSync('src/plugins/player/index.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const api = {}
new Function('exports', 'require', js)(api, id => mocks[id])
function moduleUnderTest(name) {
  const code = ts.transpileModule(fs.readFileSync('src/core/player/' + name + '.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  new Function('exports', code)(exports)
  return exports
}
function testDelayedLoad(requests) {
  const submitted = []
  const timers = new Map()
  let id = 0
  const deps = {
    ...mocks,
    './playList': { playMusic: track => submitted.push(track.id) },
    'react-native-background-timer': { default: {
      setTimeout(fn) { timers.set(++id, fn); return id },
      clearTimeout(key) { timers.delete(key) },
    } },
  }
  const utils = {}
  const code = ts.transpileModule(fs.readFileSync('src/plugins/player/utils.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  new Function('exports', 'require', code)(utils, key => deps[key] ?? {})
  function load(id) {
    const request = requests.begin(() => {})
    utils.setResource({ id }, 'mock', 0, request.canPlay)
    request.finish()
  }
  function flush() {
    assert.equal(timers.size, 1)
    for (const fn of timers.values()) fn()
    timers.clear()
  }
  load(1)
  load(2)
  requests.invalidate()
  flush()
  assert.deepEqual(submitted, [1])
  load(3)
  load(4)
  load(5)
  flush()
  assert.deepEqual(submitted, [1, 3, 5])
}
async function testNativeQueue(requests) {
  let queue = []
  let errors = 0
  let plays = 0
  let interrupt = ''
  const native = {
    async getCurrentTrack() { return 0 },
    async add(tracks) { queue.push(...tracks) },
    async getQueue() { return queue.slice() },
    async skip(i) { assert.ok(i >= 0) },
    async pause() {},
    async seekTo() {},
    async play() { plays++ },
    async remove(indices) { queue = queue.filter((_, i) => !indices.includes(i)) },
  }
  for (const [name, fn] of Object.entries(native)) {
    native[name] = async(...args) => {
      const value = await fn(...args)
      if (interrupt === name) requests.invalidate()
      if (interrupt === 'fail' && name === 'skip') throw Error('skip')
      return value
    }
  }
  global.app_event = { playerError() { errors++ } }
  const dependencies = {
    ...mocks,
    'react-native-track-player': { default: native },
    '@/config': { defaultUrl: 'placeholder' },
    '@/store/setting/state': { default: { setting: {} } },
  }
  const code = ts.transpileModule(fs.readFileSync('src/plugins/player/playList.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const playlist = {}
  new Function('exports', 'require', code)(playlist, id => dependencies[id])
  const submit = id => {
    const request = requests.begin(() => {})
    request.finish()
    assert.equal(request.current(), false)
    assert.equal(request.canPlay(), true)
    return playlist.playMusic({ id, meta: {} }, 'mock', 1, request.canPlay)
  }
  for (interrupt of ['getCurrentTrack', 'add', 'getQueue', 'skip', 'pause', 'seekTo', 'fail']) {
    await submit('old')
    assert.equal(queue.length, 0, interrupt)
    assert.equal(plays, 0, interrupt)
  }
  assert.equal(errors, 1)
  interrupt = ''
  await Promise.all([submit('first'), submit('last')])
  assert.equal(plays, 1)
  assert.deepEqual(queue.map(t => t.musicId), ['last', 'last'])
  await submit('next')
  assert.equal(plays, 2)
  assert.deepEqual(queue.map(t => t.musicId), ['next', 'next'])
}
async function testSessionLyrics(){
  const {EventEmitter}=require('node:events')
  const app=global.app_event=new EventEmitter()
  const settings=global.state_event=new EventEmitter()
  const key='player.lockScreenLyrics'
  const setting={[key]:false}
  const musicInfo={id:'a',lrc:'[00:01.00]A'}
  const sent=[]
  const noop=()=>{}
  const deps={
    '@/Chengyin/lockLyrics':moduleUnderTest('../../Chengyin/lockLyrics'),
    '@/store/setting/state':{default:{setting}},
    '@/store/player/state':{default:{musicInfo}},
    '@/plugins/player/utils':{updateNowPlayingTitles:async data=>{sent.push(data)}},
    '@/core/lyric':{init:noop,toggleTranslation:noop,toggleRoma:noop,setPlaybackRate:noop,play:noop,pause:noop,stop:noop,setLyric:noop},
    '@/core/desktopLyric':{onDesktopLyricPositionChange:noop,onLyricLinePlay:noop},
  }
  const init={}
  const code=ts.transpileModule(fs.readFileSync('src/core/init/player/lyric.ts','utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText
  new Function('exports','require',code)(init,id=>deps[id])
  await init.default(setting)
  app.emit('lyricUpdated')
  assert.equal(sent.length,0)
  setting[key]=true
  settings.emit('configUpdated',[key])
  assert.equal(JSON.parse(sent.at(-1).lyricInfo).songId,'a')
  app.emit('pause')
  app.emit('play')
  assert.equal(sent.length,1)
  musicInfo.id='b'
  musicInfo.lrc=null
  app.emit('musicToggled')
  assert.equal(sent.at(-1).lyricInfo,'')
  musicInfo.lrc='[00:02.00]B'
  app.emit('lyricUpdated')
  assert.equal(JSON.parse(sent.at(-1).lyricInfo).songId,'b')
  app.emit('stop')
  app.emit('lyricUpdated')
  assert.equal(sent.at(-1).lyricInfo,'')
  app.emit('play')
  assert.ok(sent.at(-1).lyricInfo)
  setting[key]=false
  settings.emit('configUpdated',[key])
  assert.equal(sent.at(-1).lyricInfo,'')
  console.log('Session lyric opt-in, switching, pause, late results and clearing passed')
}
async function main() {
  await testSessionLyrics()
  const { requests } = moduleUnderTest('requests')
  const { diagnose } = moduleUnderTest('diagnosis')
  const sample = { delta: 2, volume: 1, playing: true }
  assert.match(diagnose(sample), /不能确认实际出声/)
  assert.match(diagnose({ ...sample, system: 0, gain: 0 }), /系统媒体静音.*\n播放器静音/)
  assert.match(diagnose({ ...sample, changed: true }), /重试/)
  assert.match(diagnose({ ...sample, delta: 0 }), /停滞/)
  assert.match(diagnose({ ...sample, buffering: true }), /缓冲/)
  assert.match(diagnose({ ...sample, failed: true }), /失败/)
  testDelayedLoad(requests)
  await testNativeQueue(requests)
  const { playback } = moduleUnderTest('session')
  const preparing = requests.checkpoint()
  requests.invalidate()
  assert.equal(preparing(), false)
  let cleanups = 0
  const old = requests.begin(() => cleanups++)
  const latest = requests.begin(() => cleanups++)
  old.finish()
  assert.equal(old.current(), false)
  assert.equal(latest.current(), true)
  assert.equal(cleanups, 1)
  requests.invalidate()
  latest.finish()
  assert.equal(cleanups, 2)
  assert.equal(latest.current(), false)
  playback.transition('playing')
  await playback.seek(async() => {})
  assert.equal(playback.read(), 'playing')
  await playback.seek(async() => playback.transition('paused'))
  assert.equal(playback.read(), 'paused')
  await assert.rejects(playback.seek(async() => { throw Error('seek') }))
  assert.equal(playback.read(), 'paused')
  playback.syncTransport(true)
  let finishSeek
  const firstSeek = playback.seek(() => new Promise(resolve => { finishSeek = resolve }))
  assert.equal(playback.isPlaying(), true)
  await playback.seek(async() => {})
  finishSeek()
  await firstSeek
  assert.equal(playback.read(), 'playing')
  playback.transition('buffering')
  playback.syncTransport(false)
  assert.equal(playback.read(), 'buffering')
  assert.equal(playback.isPlaying(), false)
  console.log('Late response, cancellation and seek races passed')
  const run = () => api.initial({ volume: 1, playRate: 1, cacheSize: 1024 })
  const pair = await Promise.allSettled([run(), run()])
  assert.ok(pair.every(item => item.status === 'rejected' && item.reason.message === 'setup'))
  assert.equal(setups, 1)
  assert.equal(state.isIniting, false)
  await assert.rejects(run(), /volume/)
  assert.equal(api.isInitialized(), false)
  await Promise.all([run(), run()])
  assert.equal(api.isInitialized(), true)
  assert.equal(setups, 2)
  assert.equal(config, 2)
  await run()
  assert.equal(setups, 2)
  state.isInitialized = false
  await run()
  assert.equal(setups, 3)
  console.log('Player concurrency, failure recovery, configuration retry and recreation passed')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
