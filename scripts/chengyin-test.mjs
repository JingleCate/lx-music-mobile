import assert from 'node:assert/strict'
import { validateLists } from '../src/Chengyin/backup.ts'
import { accentColor, rank, sleepLabel, timedWords } from '../src/Chengyin/logic.ts'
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
assert.equal(sleepLabel(3599.2), '01:00:00')
assert.equal(sleepLabel(-1), '00:00')
assert.equal(sleepLabel(61), '01:01')
assert.equal(accentColor(99, true), accentColor(0, true))
assert.notEqual(accentColor(2, false), accentColor(2, true))
const playlist = { id: 'one', name: '收藏', list: [{ id: 'music', source: 'local', name: '测试', meta: {} }] }
validateLists([playlist])
assert.throws(() => validateLists([playlist, playlist]))
assert.throws(() => validateLists([{ ...playlist, list: [null] }]))
assert.throws(() => validateLists([{ ...playlist, list: [{ name: '缺失编号' }] }]))
validateLists([{ ...playlist, list: [{ name: '旧版' }] }], true)
console.log('Chengyin checks passed')
