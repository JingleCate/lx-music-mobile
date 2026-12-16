import assert from 'node:assert/strict'
import { rank, timedWords } from '../src/Chengyin/logic.ts'
const data = { pinned: ['x', 'a'], order: ['b', 'a', 'c'], recent: [
  { list: 'c', id: '1' }, { list: 'b', id: '2' }, { list: 'c', id: '1' },
] }
const result = rank(['c', 'a', 'b', 'd'], data)
assert.deepEqual(result.ordered, ['a', 'b', 'c', 'd'])
assert.deepEqual(result.frequent, ['c', 'b'])
assert.deepEqual(result.recent.map(item => item.id), ['1', '2'])
assert.deepEqual(rank([], { recent: [], pinned: [], order: [] }).ordered, [])
const raw = '[00:02.50]<0,75>A<75,65>B'
assert.deepEqual(timedWords(raw, 2500, 'AB').map(w => [w.at, w.end]), [[2500, 2575], [2575, 2640]])
assert.deepEqual(timedWords(raw, 2500, 'CD'), [])
assert.deepEqual(timedWords(raw, 2501, 'AB'), [])
assert.deepEqual(timedWords('[00:02.50]AB', 2500, 'AB'), [])

const { getPlaybackSourceState } = await import('../src/Chengyin/playbackSource.ts')
const custom = [{ id: 'user_api_1' }]
const ready = { status: true }
const pending = { status: false, message: 'initing' }
assert.equal(getPlaybackSourceState('', [], [], pending), 'import')
assert.equal(getPlaybackSourceState('', custom, [], pending), 'select')
assert.equal(getPlaybackSourceState('user_api_removed', custom, [], ready), 'missing')
assert.equal(getPlaybackSourceState('user_api_1', custom, [], pending), 'initializing')
assert.equal(getPlaybackSourceState('user_api_1', custom, [], { status: false, message: 'load_failed' }), 'failed')
assert.equal(getPlaybackSourceState('user_api_1', custom, [], ready), 'ready')
assert.equal(getPlaybackSourceState('builtin', [], [{ id: 'builtin', disabled: false }], pending), 'ready')
assert.equal(getPlaybackSourceState('builtin', [], [{ id: 'builtin', disabled: true }], ready), 'missing')
console.log('Chengyin checks passed')
