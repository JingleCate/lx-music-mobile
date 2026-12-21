import { lockLyrics } from '../src/Chengyin/lockLyrics.ts'
import assert from 'node:assert/strict'
import { validateLists } from '../src/Chengyin/backup.ts'
import { qualityTags, lyricInk, palette, reorder, bookmarkMatches, queueStart, queueRowHeight, queueShift, queueLayout, progressAt, lyricIndex, accentColor, rank, sleepLabel, characterTimes, timedWords } from '../src/Chengyin/logic.ts'
assert.equal(queueStart(-1,560,62),0)
assert.equal(queueStart(1,560,62),0)
assert.equal(queueStart(180,560,62),178)
assert.equal(queueStart(180,210,86),180)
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
assert.equal(accentColor(99, true), accentColor(4, true))
assert.equal(accentColor(undefined, false), '#ff8200')
assert.equal(accentColor(3, false), '#31c27c')
assert.equal(accentColor(0, false), '#0078e8')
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
  assert.equal(offset,(later+1000)*56+(later?90:0))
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

import { catalog, due, lifetime } from '../src/Chengyin/catalog.ts'
const clock = Date.now
try {
  let now = 1700000000000
  Date.now = () => now
  const requests = []
  const read = async fresh => { requests.push(fresh); return 'ok' }
  const id = 'list:wy:42'
  await Promise.all([catalog(id,false,read),catalog(id,false,read)])
  now += lifetime - 1
  assert.equal(due(id),1)
  await catalog(id,false,read)
  now++
  await catalog(id,false,read)
  await catalog(id,true,read)
  await catalog('list:kg:42',false,read)
  assert.deepEqual(requests,[true,false,true,true,true])
  await assert.rejects(catalog('failure',false,async()=>{throw Error('offline')}))
  assert.equal(due('failure'),0)
  assert.equal(await catalog('failure',false,read),'ok')
  console.log('Catalog TTL, concurrent loads, manual refresh, platform isolation and retries passed')
} finally { Date.now = clock }

assert.deepEqual(characterTimes('[00:01.00]<0,600>甲乙<900,200>丙',1000,'甲乙丙').map(w=>[w.at,w.end]),[[1000,1300],[1300,1600],[1900,2100]])
assert.deepEqual(characterTimes('',1000,'甲乙',2000).map(w=>w.at),[1000,1500])
assert.equal(characterTimes('',500,'甲',500)[0].end>500,true)
console.log('Per-character timing, rests and line-only estimates passed')

for (const scale of [0.85,1,1.15,1.3,1.6,2]) {
  const height=queueRowHeight(scale)
  assert.ok(height>=62 && height>=scale*45+16)
  for(const target of [-4,-1,0,1,4]){
    const positions=[]
    for(let i=-5;i<=5;i++){
      if(i===0){positions.push(target);continue}
      const {inputRange:[a,b],outputRange:[lo,hi]}=queueShift(i,height)
      const shift=y=>lo+(hi-lo)*Math.min(1,Math.max(0,(y-a)/(b-a)))
      assert.equal(shift(0),0)
      assert.equal(shift((a+b)/2),-Math.sign(i)*height/2)
      positions.push(i+shift(target*height)/height)
    }
    assert.deepEqual(positions.sort((a,b)=>a-b),[-5,-4,-3,-2,-1,0,1,2,3,4,5])
  }
  for (const later of [0,1,12]) {
    let y=later?46:0
    for(let index=0;index<1000;index++){
      const row=queueLayout(index,later,height)
      assert.equal(row.offset,y)
      y+=row.length
    }
    assert.equal(y,1000*height+(later?90:0))
  }
}
console.log('Queue offsets across six font scales passed')

for (const [,light,dark] of palette) {
  for (const night of [false,true]) {
    const ink=lyricInk(night?dark:light,night)
    const [r,g,b]=ink.slice(1).match(/../g).map(c=>parseInt(c,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
    const luminance=.2126*r+.7152*g+.0722*b
    assert.ok(night?luminance>=.47:luminance<=.117)
  }
}

assert.notEqual(lyricInk('#ff8200',false,'#ffffff'),lyricInk('#ff8200',false,'#000000'))

const tagged={source:'wy',meta:{qualitys:[{type:'320k'},{type:'128k'}],_qualitys:{'320k':{},flac:{},flac24bit:{}}}}
assert.deepEqual(qualityTags(tagged),['128K','320K','FLAC','FLAC 24bit'])
assert.deepEqual(qualityTags(tagged,['128k','flac']),['128K','FLAC'])
assert.deepEqual(qualityTags(tagged,[]),[])
assert.deepEqual(qualityTags({source:'local',meta:{ext:'wav'}}),['WAV'])

{
  const song={id:'demo',name:'Test',singer:'Test',lrc:'[00:01.5][01:02.30]AB',tlrc:'[00:01.500]XY',lxlrc:'[00:01.50]<0,200>A<200,150>B'}
  const info=JSON.parse(lockLyrics(song,true))
  assert.equal(info.lyric,'[00:01.500]AB\n[01:02.300]AB\n')
  assert.equal(info.translationLyric,'[00:01.500]XY\n')
  assert.ok(info.rawLyric.includes('<00:01.500>A<00:01.700>B<00:01.850>'))
  assert.equal(JSON.parse(lockLyrics(song,false)).translationLyric,undefined)
  assert.equal(JSON.parse(lockLyrics({...song,lxlrc:null},true)).rawLyric,undefined)
  assert.equal(JSON.parse(lockLyrics({...song,lrc:'untimed'},true)).noLyric,true)
  assert.equal(lockLyrics({...song,lrc:null},true),'')
  assert.equal(lockLyrics({...song,id:null},true),'')
  assert.equal(JSON.parse(lockLyrics({...song,lrc:'[00:01.00]'+'x'.repeat(50000)},false)).noLyric,true)
  console.log('Lock screen line, word, translation, empty and oversized timelines passed')
}
