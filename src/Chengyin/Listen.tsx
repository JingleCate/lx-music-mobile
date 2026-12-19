import { Page } from './Entrance'
import { Pulse } from './Motion'
import { dockOverlap } from './design'
import { lazy, useEffect, useState } from 'react'
import { Keyboard, BackHandler, ScrollView, View } from 'react-native'
import { createList, getListMusics, removeUserList, updateUserList } from '@/core/list'
import { useTheme } from '@/store/theme/hook'
import { useMyList } from '@/store/list/hook'
import { usePlayInfo } from '@/store/player/hook'
import { getList } from '@/core/player/playInfo'
import { useNotice } from './notice'
import { change, useLibraryValue } from './library'
import { Label, Art, Action, row } from './Controls'
import { neutral, panel, space, textSize } from './design'
import Glyph from './Glyph'
import QueueButton from './QueueButton'
import { Dialog, DialogButton } from './ui'
import { FieldInput, Button } from './gluestack'
import type { Bookmark } from './Collection'
const Discover = lazy(() => import('./Discover'))

export default function Listen({select, recent}: {select:(id:string)=>void,recent:number}) {
  const toast = useNotice()
  const t = useTheme()
  const lists = useMyList()
  const grid = useLibraryValue('grid')
  const saved = useLibraryValue('saved') ?? []
  const [online, show] = useState<Bookmark>()
  const [focused,focus]=useState(false)
  const [name, rename] = useState('')
  const [edit, set] = useState<string>()
  const [deleting, confirmDelete] = useState(false)
  const selected = lists.find(l=>l.id===edit)

  const [busy, wait] = useState(false)
  const [summaries, update] = useState<Record<string,{count:number,pic?:string|null}>>({})
  const {playerListId} = usePlayInfo()
  const [count, setCount] = useState(0)
  useEffect(()=>{
    let live = true
    const versions = new Map<string,number>()
    const refresh = (ids?:string[]) => {
      setCount(getList(playerListId).length)
      for (const list of lists) {
        if (ids && !ids.includes(list.id)) continue
        const n = (versions.get(list.id) ?? 0)+1
        versions.set(list.id,n)
        void getListMusics(list.id).then(songs=>{
          if (!live || n!==versions.get(list.id)) return
          const summary = {count:songs.length,pic:songs.find(s=>s.meta.picUrl)?.meta.picUrl}
          update(old=>({...old,[list.id]:summary}))
        }).catch(()=>{})
      }
    }
    refresh()
    global.app_event.on('myListMusicUpdate',refresh)
    return ()=>{live=false;global.app_event.off('myListMusicUpdate',refresh)}
  },[lists,playerListId])
  useEffect(()=>{
    if (!online) return
    const sub=BackHandler.addEventListener('hardwareBackPress',()=>{show(undefined);return true})
    return ()=>sub.remove()
  },[online])
  const close=()=>{Keyboard.dismiss();focus(false);set(undefined);confirmDelete(false);rename('')}
  const cancel=()=>deleting ? confirmDelete(false) : close()
  const unchanged=!name.trim() || selected?.name===name.trim()
  const save=async()=>{
    if (busy || (!deleting && unchanged)) return
    wait(true)
    try {
      const item=lists.find(l=>l.id===edit)
      if (!edit) await createList({name:name.trim()})
      else if (item && 'locationUpdateTime' in item && item.id!=='love' && item.id!=='default') {
        if (deleting) await removeUserList([item.id])
        else await updateUserList([{...item,name:name.trim()}])
      }
      close()
    } catch {toast('歌单更新失败')} finally {wait(false)}
  }
  if (online) return <Page depth={1}><Discover initial={online} back={()=>show(undefined)}/></Page>
  return <Page depth={0}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{padding:space.page,gap:space.lg,paddingBottom:32+dockOverlap}}>
    <View style={row}><View style={{flex:1}}><Label bold size={textSize.title}>聆听</Label></View><Action icon="plus" title="新建歌单" press={()=>set('')}/></View>
    <View style={[row,panel(t.isDark),{paddingVertical:4}]}>
      {['love','recent','queue'].map((id,i)=><View key={id} style={{flex:1}}>
        {i===2?<QueueButton card count={count}/>:<Button onPress={()=>select(id)} style={({pressed})=>({alignItems:'center',paddingVertical:14,gap:5,opacity:pressed?0.62:1})}>
          <View style={{alignItems:'center',justifyContent:'center',width:42,height:42,borderRadius:21,backgroundColor:t['c-primary-alpha-800'],marginBottom:4}}>
            <Glyph name={i?'later':'heart'} filled={!i} size={21} color={t['c-primary-font-active']}/>
          </View>
          <Label size={14} bold>{i?'最近播放':'喜欢的歌'}</Label>
          <Label muted size={12}>{i?recent+' 首':summaries.love?summaries.love.count+' 首':'—'}</Label>
        </Button>}
      </View>)}
    </View>
    <View style={row}><View style={{flex:1}}><Label bold size={19}>我的歌单</Label></View>
      <Action title="切换布局" icon={grid?'list':'grid-outline'} press={()=>change(s=>({grid:!s.grid}))}/>
    </View>
    <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:22}}>
      {lists.filter(l=>l.id!=='love').map(l=>{
        const info=summaries[l.id]
        const manage=()=>{if(l.id!=='default'){rename(l.name);set(l.id)}}
        return <View key={l.id} style={{width:grid?'48%':'100%'}}>
          <Button onPress={()=>select(l.id)} onLongPress={manage} style={({pressed})=>({flexDirection:grid?'column':'row',alignItems:grid?'stretch':'center',gap:10,opacity:pressed?0.76:1})}>
            {({pressed})=><><Pulse pressed={pressed} depth={0.955}><Art fluid={grid} size={grid?100:58} url={info?.pic}/></Pulse>
            <View style={{gap:2,flexGrow:1,flexShrink:1,paddingRight:40}}><Label bold>{l.id==='default'?'默认歌单':l.name}</Label><Label muted size={12}>{info?info.count+' 首':'—'}</Label></View></>}
          </Button>
          {l.id!=='default'&&<View style={{position:'absolute',bottom:0,right:0}}><Action icon="more" title="管理歌单" press={manage}/></View>}
        </View>
      })}
    </View>
    {!!saved.length && <Label bold size={19}>收藏歌单</Label>}
    {saved.map(s=><Button key={s.source+':'+s.id} onPress={()=>show(s)} style={[row,{gap:12}]}><Art url={s.img}/><View style={{flex:1}}><Label bold>{s.name}</Label>{!!s.author&&<Label muted size={13}>{s.author}</Label>}</View></Button>)}
    <Dialog visible={edit!==undefined} dismiss={()=>{if(!busy) close()}}
      icon={deleting?'trash-2':edit?'edit':'playlist'} danger={deleting}
      title={deleting?'删除歌单？':edit?'管理歌单':'新建歌单'}>
      {deleting ? <Label muted lines={0}>将删除「{selected?.name}」，此操作无法撤销。</Label> :
        <View style={[row,{minHeight:50,paddingHorizontal:14,borderRadius:14,borderWidth:1.25,
          borderColor:focused?t['c-primary']:t['c-border-background'],backgroundColor:neutral(t.isDark)}]}>
          <FieldInput accessibilityLabel="歌单名称" onFocus={()=>focus(true)} onBlur={()=>focus(false)}
            autoFocus={!edit} editable={!busy} value={name} onChangeText={rename} placeholder="输入歌单名称"
            returnKeyType="done" onSubmitEditing={()=>{void save()}} placeholderTextColor={t['c-font-label']}
            style={{minHeight:48,fontSize:15,color:t['c-font']}}/>
        </View>}
      <View style={[row,{gap:10}]}>
        {edit && !deleting ? <>
          <DialogButton label="确认" icon="check" primary busy={busy} disabled={unchanged} press={()=>{void save()}}/>
          <DialogButton label="删除" icon="trash-2" danger quiet disabled={busy}
            press={()=>{Keyboard.dismiss();focus(false);confirmDelete(true)}}/>
        </> : <>
          <DialogButton label="取消" disabled={busy} press={cancel}/>
          <DialogButton label={deleting?'删除':'创建'} icon={deleting?'trash-2':undefined} danger={deleting}
            primary busy={busy} disabled={!deleting && unchanged} press={()=>{void save()}}/>
        </>}
      </View>
    </Dialog>
  </ScrollView></Page>
}
