import { useQueue } from './useQueue'
import { cyclePlayMode, playModes } from './playMode'
import settingState from '@/store/setting/state'
import { transitions } from './motionSpec'
import { useLibraryValue } from './library'
import Glyph from './Glyph'
import { queueStart, queueLayout, queueRowHeight, queueShift } from './logic'
import { SheetDismiss, Dialog, DialogButton } from './ui'
import { useNotice } from './notice'
import { Action, Label, row as inline } from './Controls'
import type { CellRendererProps } from '@react-native/virtualized-lists'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { usePlaying } from './usePlaying'
import SongRow from './SongRow'
import { playSelection } from './playback'
import { memo, type MutableRefObject, createContext, useContext, useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, StyleSheet, useWindowDimensions, FlatList, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'

// Stack the actual FlatList cells. Raising only the nested card lets the
// following cell paint over it when dragging down.
const keys=new WeakMap<object,string>()
let sequence=0
function laterKey(item:object){
  if(!keys.has(item))keys.set(item,'later-'+(++sequence))
  return keys.get(item)!
}
const DraggedRow=createContext(-1)
const SlotHeight=createContext(0)
type Commands={
  play:(id:string)=>void
  remove:(id:string)=>void
  began:(index:number,y:number)=>void
  move:(y:number,finish?:boolean)=>void
  cancel:()=>void
}

const QueueTrack=memo(function QueueTrack({song,id,compact,active,playing,index,raised,commands}:{
  song:LX.Music.MusicInfo,id:string,compact:boolean,active:boolean,playing:boolean,index:number,
  raised:boolean,commands:MutableRefObject<Commands>
}){
  return <>
    <SongRow item={song} compact={compact} queue playing={playing} active={active}
      onPlay={()=>commands.current.play(id)}/>
    {active ? <View style={{width:44}}/> :
      <Action title="移出队列" icon="remove-circle-outline" size={18} press={()=>commands.current.remove(id)}/>}
    <Handle index={index} raised={raised} commands={commands}/>
  </>
})

function Handle({index,raised,commands}:{index:number,raised:boolean,commands:MutableRefObject<Commands>}){
  const theme=useTheme()
  return <View accessible accessibilityLabel="拖动排序" style={{height:48,width:44,justifyContent:'center',alignItems:'center'}}
    onStartShouldSetResponder={()=>true}
    onResponderGrant={e=>commands.current.began(index,e.nativeEvent.pageY)}
    onResponderMove={e=>commands.current.move(e.nativeEvent.pageY)}
    onResponderRelease={e=>commands.current.move(e.nativeEvent.pageY,true)}
    onResponderTerminationRequest={()=>false} onResponderTerminate={()=>commands.current.cancel()}>
    <Glyph name="reorder-three-outline" size={24} color={theme[raised?'c-primary':'c-font-label']}/>
  </View>
}
function QueueCell({index,style,onLayout,onFocusCapture,children}:CellRendererProps<unknown>){
  const dragging=useContext(DraggedRow)
  const height=useContext(SlotHeight)
  const previous=useRef({index,dragging})
  const [shift]=useState(()=>new Animated.Value(0))
  useLayoutEffect(()=>{
    const last=previous.current
    previous.current={index,dragging}
    const delta=last.index-index
    // A manual drag has already animated the neighbouring slots.
    if(!height || dragging>=0 || last.dragging>=0 || !delta){
      if(delta || dragging>=0 || !height)shift.setValue(0)
      return
    }
    shift.setValue(Math.sign(delta)*height)
    const settle=Animated.timing(shift,{...transitions.enter,toValue:0,useNativeDriver:true,isInteraction:false})
    settle.start()
    return ()=>settle.stop()
  },[index,dragging,height,shift])
  return <Animated.View onLayout={onLayout} {...{onFocusCapture}} style={[style,{zIndex:dragging===index?2:0,transform:[{translateY:shift}]}]}>{children}</Animated.View>
}

export default function Queue({close,onReady}:{close:()=>void,onReady?:(ready:boolean)=>void}) {
  const theme = useTheme()
  const toast = useNotice()
  const [confirm, ask] = useState(false)
  const dismiss=useContext(SheetDismiss) ?? close
  const {currentId,playerListId,items,songs,editing,clear,revise,reorderLater,removeLater,
    moveTempToFront,clearTempPlayeList}=useQueue(dismiss,ask)
  const rows = useMemo(() => [
    ...items.map(item => ({ kind: 'later' as const, item })),
    ...songs.map(item => ({ kind: 'song' as const, item })),
  ], [items, songs])
  const ref = useRef<FlatList<typeof rows[number]>>(null)
  const [manual, browse] = useState(false)
  const playing = usePlaying()
  const mode = playModes[useSettingValue('player.togglePlayMethod')]
  const cycle = () => cyclePlayMode(settingState,updateSetting,toast)
  const index = useMemo(()=>rows.findIndex(r=>r.kind==='song' && r.item.id===currentId),[rows,currentId])
  const {width,height:screenHeight,fontScale}=useWindowDimensions()
  const compact=width/fontScale<420
  const rowHeight=queueRowHeight(fontScale)
  const [height, measure] = useState(0)
  const motion=useLibraryValue('motion')
  const scrollY=useRef(0)
  const [initial]=useState(()=>({index,start:queueStart(index,screenHeight*0.7,rowHeight)}))
  const located=useRef(false)
  const tapped=useRef<string>()
  useLayoutEffect(()=>{
    if(!height || !onReady)return
    const frame=requestAnimationFrame(()=>onReady(true))
    return ()=>cancelAnimationFrame(frame)
  },[height,onReady])
  const [flash]=useState(()=>new Animated.Value(0))
  useLayoutEffect(()=>{
    if (!height) return
    if(!located.current){
      located.current=true
      // initialScrollIndex already positions this viewport. Never race it with
      // a second scroll or a highlight pulse during the sheet entrance.
      if(initial.index===index)return
    }
    const selected=!!currentId && tapped.current===currentId
    tapped.current=undefined
    if (index<0 || (manual && !selected)) return
    const layout=queueLayout(index,items.length,rowHeight)
    const end=queueLayout(rows.length-1,items.length,rowHeight)
    const visible=layout.offset+layout.length-rowHeight>=scrollY.current && layout.offset+layout.length<=scrollY.current+height
    const offset=selected && visible ? scrollY.current : Math.max(0,Math.min(end.offset+end.length-height,layout.offset+layout.length-rowHeight-height/3))
    const distance=offset-scrollY.current
    if(!motion){
      if(!distance)return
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
      if(distance)ref.current?.scrollToOffset({offset,animated:true})
      pulse.start()
    })
    return ()=>{cancelAnimationFrame(frame);pulse.stop();flash.setValue(0)}
  },[index,currentId,height,manual,items.length,rows.length,rowHeight,motion,flash])
  const edgeFrame=useRef<number>()
  const edgeTime=useRef<number>()
  const stopEdge=()=>{
    if(edgeFrame.current!==undefined)cancelAnimationFrame(edgeFrame.current)
    edgeFrame.current=undefined
    edgeTime.current=undefined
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
    // Stop any in-flight native locate animation before sampling the origin.
    ref.current?.scrollToOffset({offset:scrollY.current,animated:false})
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
      if((center>=rowHeight && center<=height-rowHeight) || height<=2*rowHeight){stopEdge();return}
      if(edgeFrame.current===undefined){
        edgeFrame.current=requestAnimationFrame(now=>{
          edgeFrame.current=undefined
          if(drag.current!==d || d.settling)return
          const dt=edgeTime.current===undefined?16:Math.max(0,Math.min(32,now-edgeTime.current))
          edgeTime.current=now
          // Re-evaluate against the latest finger position. Keep speed in dp/s
          // so a 120 Hz screen does not scroll twice as fast as a 60 Hz screen.
          const pos=layout.offset+layout.length-rowHeight/2+d.y-d.start-d.origin
          const amount=pos<rowHeight?Math.max(-1,Math.min(0,(pos-rowHeight)/rowHeight)):
            Math.min(1,Math.max(0,(pos-height+rowHeight)/rowHeight))
          const bottom=queueLayout(last,items.length,rowHeight)
          const target=Math.max(0,Math.min(bottom.offset+bottom.length-height,
            scrollY.current+amount*dt*0.45))
          if((target-scrollY.current)*amount<=0){stopEdge();return}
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
          reorderLater(d.from,to)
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
  const actions:Commands={
    began,move,cancel,
    play:id=>{
      if(!playerListId || editing.current || drag.current)return
      tapped.current=id
      void playSelection(playerListId,id).finally(()=>{if(tapped.current===id)tapped.current=undefined})
    },
    remove:id=>{browse(true);void revise(id)},
  }
  const commands=useRef(actions)
  useLayoutEffect(()=>{commands.current=actions})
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
      <Action title="关闭队列" icon="x" press={dismiss}/>
    </View>
    <Dialog danger title="清空播放队列？" icon="trash-2" visible={confirm} dismiss={()=>ask(false)}>
      <Label muted lines={0}>将停止播放并清空当前队列，原歌单会保留。</Label>
      <View style={[inline,{gap:12}]}><DialogButton label="取消" press={()=>ask(false)}/><DialogButton label="清空" icon="trash-2" danger press={()=>{void clear()}}/></View>
    </Dialog>
    <SlotHeight.Provider value={motion?rowHeight:0}>
    <DraggedRow.Provider value={raised}>
    <FlatList initialScrollIndex={initial.start} CellRendererComponent={QueueCell} removeClippedSubviews={false} scrollEnabled={dragging<0} extraData={raised} ref={ref} getItemLayout={(_,i)=>queueLayout(i,items.length,rowHeight)} onLayout={e=>measure(e.nativeEvent.layout.height)} onScroll={e=>{if(!drag.current)scrollY.current=e.nativeEvent.contentOffset.y}} scrollEventThrottle={16} onScrollBeginDrag={()=>browse(true)} style={{ flex: 1 }} contentContainerStyle={{ paddingLeft:18,paddingRight:14 }} data={rows} initialNumToRender={10} maxToRenderPerBatch={8} windowSize={7}
      keyExtractor={row=>row.kind==='song'?'song-'+row.item.id:laterKey(row.item)}
      ListHeaderComponent={<View>
        {!!items.length && <View style={[inline,{height:46,justifyContent:'space-between'}]}><Label muted>稍后播放 · {items.length}</Label>{button('清空稍后播放',clearTempPlayeList)}</View>}
      </View>}
      ListEmptyComponent={!currentId ? <Text color={theme['c-font-label']}>队列为空</Text> : null}
      renderItem={({ item: row, index }) => {
        if (row.kind === 'song') {
          const item = row.item
          const song = 'progress' in item ? item.metadata.musicInfo : item
          return <View>
            {items.length > 0 && index === items.length && <View style={{height:44,justifyContent:"center"}}><Label muted>当前列表 · {songs.length}</Label></View>}
            <Animated.View style={rowStyle(index)}>
              {currentId===item.id && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{opacity:flash,borderRadius:14,backgroundColor:theme['c-primary-alpha-800']}]}/>}
              <QueueTrack song={song} id={item.id} compact={compact} active={currentId===item.id}
                playing={currentId===item.id && playing} index={index} raised={index===raised} commands={commands}/>
            </Animated.View>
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
              removeLater(item)
            })}
            <Handle index={index} raised={index===raised} commands={commands}/>
          </Animated.View>
        )
      }} />
    </DraggedRow.Provider>
    </SlotHeight.Provider>
    </>
  )
}
