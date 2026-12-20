import { cyclePlayMode, playModes } from './playMode'
import settingState from '@/store/setting/state'
import { transitions } from './motionSpec'
import { useLibraryValue } from './library'
import Glyph from './Glyph'
import { queueLayout, queueRowHeight, queueShift, reorder } from './logic'
import { Dialog, DialogButton } from './ui'
import { stop } from '@/core/player/player'
import { setPlayListId, setPlayMusicInfo, updatePlayIndex } from '@/core/player/playInfo'
import { clearPlayedList } from '@/core/player/playedList'
import { overwriteListMusics } from '@/core/list'
import { LIST_IDS } from '@/config/constant'
import playerActions from '@/store/player/action'
import { useNotice } from './notice'
import { Action, Label, row as inline } from './Controls'
import type { CellRendererProps } from '@react-native/virtualized-lists'
import { clearTempPlayeList } from '@/core/player/tempPlayList'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { usePlaying } from './usePlaying'
import SongRow from './SongRow'
import { usePlayInfo, usePlayerMusicInfo } from '@/store/player/hook'
import { getList } from '@/core/player/playInfo'
import { editQueue, playSelection } from './playback'
import { createContext, useContext, useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, StyleSheet, useWindowDimensions, FlatList, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import player from '@/store/player/state'
import { moveTempToFront, removeTempPlayList } from '@/core/player/tempPlayList'

// Stack the actual FlatList cells. Raising only the nested card lets the
// following cell paint over it when dragging down.
const keys=new WeakMap<object,string>()
let sequence=0
function laterKey(item:object){
  if(!keys.has(item))keys.set(item,'later-'+(++sequence))
  return keys.get(item)!
}
const DraggedRow=createContext(-1)
function QueueCell({index,style,onLayout,onFocusCapture,children}:CellRendererProps<unknown>){
  const raised=useContext(DraggedRow)===index
  return <View onLayout={onLayout} {...{onFocusCapture}} style={[style,{zIndex:raised?2:0}]}>{children}</View>
}

export default function Queue({close}:{close:()=>void}) {
  const theme = useTheme()
  const toast = useNotice()
  const [confirm, ask] = useState(false)
  const editing = useRef(false)
  const clear = async()=>{
    ask(false)
    try {
      await editQueue(async()=>{
      await stop()
      clearTempPlayeList()
      clearPlayedList()
      setPlayListId(null)
      setPlayMusicInfo(null,null)
      setSongs([])
      close()
      })
    } catch {toast('停止播放失败')}
  }
  // Detach the playing sequence before editing it. Never remove from the source playlist.
  const revise = async(id:string, to?:number)=>{
    if (editing.current || !playerListId || (to===undefined && id===current.id)) return
    editing.current=true
    const original=player.playMusicInfo.musicInfo
    try {
      const source=songs.filter((s):s is LX.Music.MusicInfo=>!('progress' in s))
      const from=source.findIndex(s=>s.id===id)
      if (source.length!==songs.length || from<0 || from===to) return
      const remaining=to===undefined ? source.filter(s=>s.id!==id) : reorder(source,from,to)
      await editQueue(async()=>{
      const latest=getList(playerListId)
      if(player.playInfo.playerListId!==playerListId || player.playMusicInfo.musicInfo!==original ||
        latest.length!==songs.length || latest.some((it,i)=>it.id!==songs[i].id))return
      await overwriteListMusics(LIST_IDS.TEMP,remaining)
      if (player.playInfo.playerListId!==playerListId || player.playMusicInfo.musicInfo!==original) return
      setPlayListId(LIST_IDS.TEMP)
      if (!player.playMusicInfo.isTempPlay && original) playerActions.setPlayMusicInfo(LIST_IDS.TEMP, original, false)
      clearPlayedList()
      updatePlayIndex()
      setSongs(remaining)
      })
    } catch {toast('无法更新播放队列')} finally {editing.current=false}
  }
  const { playerListId } = usePlayInfo()
  const current = usePlayerMusicInfo()
  const [songs, setSongs] = useState<Array<LX.Music.MusicInfo | LX.Download.ListItem>>(() => getList(playerListId))
  useEffect(() => {
    const refresh = (ids?: string[]) => {
      if (ids && playerListId && !ids.includes(playerListId)) return
      setSongs(getList(playerListId).slice())
    }
    refresh()
    global.app_event.on('myListMusicUpdate', refresh)
    return () => { global.app_event.off('myListMusicUpdate', refresh) }
  }, [playerListId])
  const [items, setItems] = useState(() => [...player.tempPlayList])
  useEffect(() => {
    const update = () => { setItems([...player.tempPlayList]) }
    update()
    global.state_event.on('playTempPlayListChanged', update)
    return () => { global.state_event.off('playTempPlayListChanged', update) }
  }, [])
  const rows = useMemo(() => [
    ...items.map(item => ({ kind: 'later' as const, item })),
    ...songs.map(item => ({ kind: 'song' as const, item })),
  ], [items, songs])
  const ref = useRef<FlatList<typeof rows[number]>>(null)
  const [manual, browse] = useState(false)
  const playing = usePlaying()
  const mode = playModes[useSettingValue('player.togglePlayMethod')]
  const cycle = () => cyclePlayMode(settingState,updateSetting,toast)
  const index = rows.findIndex(r=>r.kind==='song' && ('progress' in r.item?r.item.metadata.musicInfo.id:r.item.id)===current.id)
  const {width,fontScale}=useWindowDimensions()
  const compact=width/fontScale<420
  const rowHeight=queueRowHeight(fontScale)
  const [height, measure] = useState(0)
  const motion=useLibraryValue('motion')
  const scrollY=useRef(0)
  const [flash]=useState(()=>new Animated.Value(0))
  useEffect(()=>{
    if (manual || index<0 || !height) return
    const layout=queueLayout(index,items.length,rowHeight)
    const offset=Math.max(0,layout.offset+layout.length-rowHeight-height/3)
    const distance=offset-scrollY.current
    if(!motion){
      ref.current?.scrollToOffset({offset,animated:false})
      return
    }
    // For a distant track, animate only the final few rows to avoid blank list cells.
    const travel=Math.min(height*0.65,rowHeight*4)
    if(Math.abs(distance)>travel){
      ref.current?.scrollToOffset({offset:offset-Math.sign(distance)*travel,animated:false})
    }
    const pulse=Animated.sequence([
        Animated.delay(Math.abs(distance)>8?180:0),
        Animated.timing(flash,{...transitions.release,toValue:1,useNativeDriver:true,isInteraction:false}),
        Animated.timing(flash,{...transitions.enter,duration:520,toValue:0,useNativeDriver:true,isInteraction:false}),
    ])
    const frame=requestAnimationFrame(()=>{
      ref.current?.scrollToOffset({offset,animated:true})
      pulse.start()
    })
    return ()=>{cancelAnimationFrame(frame);pulse.stop();flash.setValue(0)}
  },[index,height,manual,items.length,rowHeight,motion,flash])
  const edgeFrame=useRef<number>()
  const stopEdge=()=>{
    if(edgeFrame.current!==undefined)cancelAnimationFrame(edgeFrame.current)
    edgeFrame.current=undefined
  }
  const drag = useRef<{origin:number,y:number,start:number,from:number,source:typeof rows,settling:boolean}>()
  const [dragOffset]=useState(()=>new Animated.Value(0))
  const [dragging,setDragging]=useState(-1)
  const cancel=()=>{
    stopEdge()
    drag.current=undefined
    dragOffset.setValue(0)
    setDragging(-1)
  }
  useLayoutEffect(()=>{
    if(drag.current && drag.current.source!==rows)cancel()
  },[rows])
  useEffect(()=>()=>{stopEdge();drag.current=undefined;dragOffset.stopAnimation()},[dragOffset])
  const began = (from:number,start:number)=>{
    if(editing.current || drag.current || (!playerListId && from>=items.length))return
    drag.current={origin:scrollY.current,y:start,start,from,source:rows,settling:false}
    dragOffset.setValue(0)
    browse(true)
    setDragging(from)
  }
  const move = (y:number,finish=false)=>{
    const d=drag.current
    if (!d || d.source!==rows) return cancel()
    if(d.settling)return
    const later=d.from<items.length
    const first=later?0:items.length
    const last=later?items.length-1:rows.length-1
    d.y=y
    const displacement=Math.min((last-d.from)*rowHeight,Math.max((first-d.from)*rowHeight,y-d.start+scrollY.current-d.origin))
    if(!finish){
      dragOffset.setValue(displacement)
      const layout=queueLayout(d.from,items.length,rowHeight)
      const center=layout.offset+layout.length-rowHeight/2+displacement-scrollY.current
      const speed=center<rowHeight?-6:center>height-rowHeight?6:0
      const bottom=queueLayout(last,items.length,rowHeight)
      const target=Math.max(0,Math.min(bottom.offset+bottom.length-height,scrollY.current+speed))
      if(speed && height>2*rowHeight && edgeFrame.current===undefined && (target-scrollY.current)*speed>0){
        edgeFrame.current=requestAnimationFrame(()=>{
          edgeFrame.current=undefined
          if(drag.current!==d || d.settling)return
          ref.current?.scrollToOffset({offset:target,animated:false})
          scrollY.current=target
          move(d.y)
        })
      }
      return
    }
    stopEdge()
    const to=d.from+Math.round(displacement/rowHeight)
    d.settling=true
    const commit=async()=>{
      if(drag.current!==d)return
      try{
        if(d.from===to)return
        if(later){
          if(items.length!==player.tempPlayList.length || items.some((it,i)=>it!==player.tempPlayList[i]))return
          const sorted=reorder(items,d.from,to)
          player.tempPlayList.splice(0,items.length,...sorted)
          global.state_event.playTempPlayListChanged({...player.tempPlayList})
        }else await revise(songs[d.from-first].id,to-first)
      }finally{if(drag.current===d)cancel()}
    }
    if(!motion){void commit();return}
    Animated.timing(dragOffset,{...transitions.release,toValue:(to-d.from)*rowHeight,useNativeDriver:true,isInteraction:false})
      .start(({finished})=>{if(finished)void commit();else if(drag.current===d)cancel()})
  }
  const raised=drag.current?.source===rows?dragging:-1
  const rowStyle=(i:number)=>{
    // Reserve the card's padding before lift so no text or control changes position.
    const base={...inline,height:rowHeight-4,marginVertical:2,marginLeft:-10,marginRight:-6,
      paddingLeft:10,paddingRight:6,borderRadius:14}
    if(raised<0 || (i<items.length)!==(raised<items.length))return base
    if(i===raised)return {...base,backgroundColor:theme['c-content-background'],elevation:5,
      shadowColor:'#080910',transform:[{translateY:dragOffset}]}
    return {...base,transform:[{translateY:dragOffset.interpolate(queueShift(i-raised,rowHeight))}]}
  }
  const handle=(i:number)=><View accessible accessibilityLabel="拖动排序" style={{height:48,width:44,justifyContent:'center',alignItems:'center'}}
    onStartShouldSetResponder={()=>true}
    onResponderGrant={e=>began(i,e.nativeEvent.pageY)}
    onResponderMove={e=>move(e.nativeEvent.pageY)}
    onResponderRelease={e=>move(e.nativeEvent.pageY,true)}
    onResponderTerminationRequest={()=>false} onResponderTerminate={cancel}>
    <Glyph name="reorder-three-outline" size={24} color={theme[i===raised?'c-primary':'c-font-label']}/>
  </View>
  const button = (name: string, onPress: () => void) => (
    <TouchableOpacity accessibilityRole="button" style={{ paddingHorizontal: 4, minWidth:40,alignItems:"center", minHeight: 44, justifyContent: 'center' }} onPress={onPress}>
      <Text size={14} color={theme['c-primary-font-active']}>{name}</Text>
    </TouchableOpacity>
  )
  return (
    <>
    <View style={[inline,{paddingHorizontal:16}]}>
      <View style={{flex:1}}><Label bold size={width/fontScale<350?15:17} lines={2}>{width/fontScale<300?'队列':'播放队列'} · {rows.length}</Label></View>
      <Action title={'播放模式，'+mode.label} icon={mode.icon} press={cycle} />
      {manual && index>=0 && <Action title="定位当前歌曲" icon="locate-outline" press={()=>browse(false)}/>}
      {!!rows.length && <Action title="清空播放队列" icon="trash-2" press={()=>ask(true)}/>}
      <Action title="关闭队列" icon="x" press={close}/>
    </View>
    <Dialog danger title="清空播放队列？" icon="trash-2" visible={confirm} dismiss={()=>ask(false)}>
      <Label muted lines={0}>将停止播放并清空当前队列，原歌单会保留。</Label>
      <View style={[inline,{gap:12}]}><DialogButton label="取消" press={()=>ask(false)}/><DialogButton label="清空" icon="trash-2" danger press={()=>{void clear()}}/></View>
    </Dialog>
    <DraggedRow.Provider value={raised}>
    <FlatList CellRendererComponent={QueueCell} removeClippedSubviews={false} scrollEnabled={dragging<0} extraData={raised} ref={ref} getItemLayout={(_,i)=>queueLayout(i,items.length,rowHeight)} onLayout={e=>measure(e.nativeEvent.layout.height)} onScroll={e=>{scrollY.current=e.nativeEvent.contentOffset.y}} scrollEventThrottle={16} onScrollBeginDrag={()=>browse(true)} style={{ flex: 1 }} contentContainerStyle={{ paddingLeft:18,paddingRight:14 }} data={rows} initialNumToRender={10} maxToRenderPerBatch={8} windowSize={7}
      keyExtractor={row=>row.kind==='song'?'song-'+row.item.id:laterKey(row.item)}
      ListHeaderComponent={<View>
        {!!items.length && <View style={[inline,{height:46,justifyContent:'space-between'}]}><Label muted>稍后播放 · {items.length}</Label>{button('清空稍后播放',clearTempPlayeList)}</View>}
      </View>}
      ListEmptyComponent={!current.id ? <Text color={theme['c-font-label']}>队列为空</Text> : null}
      renderItem={({ item: row, index }) => {
        if (row.kind === 'song') {
          const item = row.item
          const song = 'progress' in item ? item.metadata.musicInfo : item
          return <View>
            {items.length > 0 && index === items.length && <View style={{height:44,justifyContent:"center"}}><Label muted>当前列表 · {songs.length}</Label></View>}
            <Animated.View style={rowStyle(index)}>
              {current.id===song.id && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{opacity:flash,borderRadius:14,backgroundColor:theme['c-primary-alpha-800']}]}/>}
              <SongRow item={song} compact={compact} queue playing={playing} active={current.id === song.id}
              onPlay={() => { if (playerListId) void playSelection(playerListId, item.id) }} />
            {current.id!==song.id && <Action title="移出队列" icon="remove-circle-outline" size={18} press={()=>{void revise(item.id)}}/>}{handle(index)}</Animated.View>
          </View>
        }
        const item = row.item
        const song = 'progress' in item.musicInfo ? item.musicInfo.metadata.musicInfo : item.musicInfo
        return (
          <Animated.View style={rowStyle(index)}>
            <View style={{flex:1}}><SongRow item={song} compact queue /></View>
            {index > 0 ? button('置顶', () => {
              moveTempToFront(item)
            }) : null}
            {button('移除', () => {
              const current = player.tempPlayList.indexOf(item)
              if (current >= 0) removeTempPlayList(current)
            })}
            {handle(index)}
          </Animated.View>
        )
      }} />
    </DraggedRow.Provider>
    </>
  )
}
