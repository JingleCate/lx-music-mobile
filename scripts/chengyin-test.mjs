import assert from 'node:assert/strict'
import { validateLists } from '../src/Chengyin/backup.ts'
import { reorder, bookmarkMatches, queueLayout, progressAt, lyricIndex, accentColor, rank, sleepLabel, timedWords } from '../src/Chengyin/logic.ts'
const timeline = Array.from({length:1000}, (_, i) => ({time:Math.floor(i/2)*100}))
for (let ms = -1; ms <= 50100; ms += 17) {
  assert.equal(lyricIndex(timeline,ms), timeline.findLastIndex(line=>line.time<=ms))
}
assert.equal(lyricIndex([],0),-1)
assert.equal(lyricIndex(timeline,0),1)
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

assert.equal(progressAt(75, 300, 240),60)
assert.equal(progressAt(-5,300,240),0)
assert.equal(progressAt(310,300,240),240)
assert.equal(progressAt(80,0,240),0)

for (const later of [0,1,17,1000]) {
  let offset = later ? 46 : 0
  for (let i=0;i<later+1000;i++) {
    const layout=queueLayout(i,later)
    assert.equal(layout.offset,offset)
    offset+=layout.length
  }
  assert.equal(offset,later*74+64000+(later?90:0))
}
const bookmark={source:'wy',id:'1'}
assert.equal(bookmarkMatches(bookmark,{...bookmark,chart:false}),true)
assert.equal(bookmarkMatches(bookmark,{...bookmark,chart:true}),false)
assert.equal(bookmarkMatches(bookmark,{...bookmark,source:'kg'}),false)

const original=['a','b','c','d']
assert.deepEqual(reorder(original,0,3),['b','c','d','a'])
assert.deepEqual(reorder(original,3,1),['a','d','b','c'])
assert.deepEqual(reorder(original,1,1),original)
assert.deepEqual(reorder(original,2,-1),original)
assert.deepEqual(original,['a','b','c','d'])
