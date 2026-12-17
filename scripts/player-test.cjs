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
    async setupPlayer() {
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
async function main() {
  const { requests } = moduleUnderTest('requests')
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
  const run = () => api.initial({ volume: 1, playRate: 1, cacheSize: 0 })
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
