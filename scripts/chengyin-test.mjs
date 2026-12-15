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
console.log('Chengyin checks passed')
