import { qualityTags } from './logic'
import { Page } from './Entrance'
import { Sheet } from './ui'
import { Button } from './gluestack'
import { useState, useCallback, useRef, createContext, useContext, type ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useMyList } from '@/store/list/hook'
import { useSettingValue } from '@/store/setting/hook'
import { addListMusics, getListMusics, removeListMusics } from '@/core/list'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { LIST_IDS } from '@/config/constant'
import { useNotice } from './notice'
import { Art, Label, row } from './Controls'
import Glyph from './Glyph'

type Song = LX.Music.MusicInfo
type Selection = { song?: Song, origin?: { list: string, id: string } }
const MenuContext = createContext<(item: Selection) => void>(() => {})
export default function SongMenu({ song, origin }: Selection) {
  const t = useTheme()
  const open = useContext(MenuContext)
  return (
    <Button accessibilityLabel="歌曲更多操作" accessibilityRole="button" style={({pressed}) => ({ width: 44, height: 48, alignItems:'center', justifyContent:'center', opacity:pressed ? 0.65 : 1 })}
      onPress={e => { e.stopPropagation(); void open({ song, origin }) }}>
      <Glyph name="more" size={20} color={t['c-font-label']} />
    </Button>
  )
}

function TrackDetails({song}:{song:Song}) {
  const t=useTheme()
  const supported=global.lx.qualityList[song.source]
  const tags=qualityTags(song,supported)
  return <View style={{paddingHorizontal:6,paddingTop:12,paddingBottom:8,gap:10}}>
    <View style={[row,{justifyContent:'space-between'}]}>
      <Label muted size={13}>时长</Label>
      <Label numeric size={13}>{song.interval || '—'}</Label>
    </View>
    <View style={[row,{gap:12}]}>
      <Label muted size={13}>{song.source==='local'?'格式':supported?'可选音质':'音质'}</Label>
      <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator persistentScrollbar fadingEdgeLength={12}
        style={{flex:1}} contentContainerStyle={{flexGrow:1,alignItems:'center',justifyContent:'flex-end',gap:6,paddingBottom:5}}>
        {tags.length ? tags.map(tag=><View key={tag} style={{flexShrink:0,backgroundColor:t['c-primary-alpha-900'],paddingHorizontal:6,paddingVertical:4,borderRadius:6}}>
          <Label size={12} active medium>{tag}</Label>
        </View>) : <Label muted size={13}>{supported?'暂无可用音质':'暂无信息'}</Label>}
      </ScrollView>
    </View>
  </View>
}

export function SongMenuHost({ children, queue=false }: { children: ReactNode, queue?:boolean }) {
  const toast = useNotice()
  const t = useTheme()
  const [target, select] = useState<Song>()
  const [liked, like] = useState(false)
  const [choose, browse] = useState(false)
  const [busy, wait] = useState(false)
  const lists = useMyList().filter(l => l.id !== 'love' && l.id !== 'default')
  const position = useSettingValue('list.addMusicLocationType')
  const request = useRef(0)
  const close = () => { request.current++; select(undefined); browse(false) }
  const open = useCallback(async({ song, origin }: Selection) => {
    const token = ++request.current
    try {
      const track = song ?? (origin && (await getListMusics(origin.list)).find(s => s.id === origin.id))
      if (token !== request.current) return
      if (!track) return toast('原歌单中已找不到这首歌')
      const favorite = (await getListMusics('love')).some(s => s.id === track.id)
      if (token !== request.current) return
      like(favorite)
      select(track)
    } catch { if (token === request.current) toast('无法读取歌曲') }
  }, [toast])
  const save = async(id: string) => {
    if (!target || busy) return
    wait(true)
    try {
      if (id === 'love' && liked) {
        await removeListMusics(id, [target.id])
        toast('已取消喜欢')
      } else if ((await getListMusics(id)).some(s => s.id === target.id)) toast('歌曲已在歌单中')
      else {
        await addListMusics(id, [target], position)
        toast(id === 'love' ? '已加入喜欢的歌' : '已加入歌单')
      }
      close()
    } catch { toast('歌单更新失败') } finally { wait(false) }
  }
  const entry = (icon: string, title: string, action: () => void, key = icon) =>
    <Button key={key} disabled={busy} onPress={action} style={({ pressed }) => [row, { gap:12,minHeight:58,borderRadius:16,paddingHorizontal:10,backgroundColor:pressed?t['c-primary-alpha-800']:'transparent',opacity:pressed?0.8:1 }]}>
      <View style={{width:36,height:36,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:icon==='heart'&&liked?t['c-primary-alpha-800']:t.isDark?'#ffffff11':'#141b280a'}}>
      <Glyph name={icon} size={20} filled={icon === 'heart' && liked} color={icon === 'heart' && liked ? t['c-primary'] : t['c-font']} />
      </View>
      <View style={{flex:1}}><Label>{title}</Label></View>
      {icon==='playlist' && <Glyph name="chevron-right" size={18} color={t['c-font-label']}/>}
    </Button>
  return <MenuContext.Provider value={open}>
    {children}
    {target && <Sheet cover={target.meta.picUrl} close={close} back={choose ? () => browse(false) : close}>
        <View style={{paddingHorizontal:18,flexShrink:1}}>
          <View style={[row,{gap:12,paddingHorizontal:6,paddingBottom:16,paddingTop:4}]}>
            {choose?<Button accessibilityLabel="返回歌曲操作" onPress={()=>browse(false)} hitSlop={8}><Glyph name="chevron-left" size={23} color={t['c-font']}/></Button>:
              <View style={{borderRadius:12,backgroundColor:t['c-content-background'],shadowColor:'#192131',elevation:4}}><Art size={56} url={target.meta.picUrl}/></View>}
            <View style={{flex:1,gap:3}}>
              <Label bold size={17}>{choose?'加入歌单':target.name}</Label>
              <Label muted size={13}>{choose?target.name:[target.singer,target.meta.albumName].filter(Boolean).join(' · ')}</Label>
            </View>
            <Button accessibilityLabel="关闭" style={{width:36,height:36,alignItems:'center',justifyContent:'center'}} hitSlop={6} onPress={close}><Glyph name="x" size={20} color={t['c-font-label']}/></Button>
          </View>
          <View style={{marginHorizontal:6,height:0.7,backgroundColor:t.isDark?'#ffffff20':'#141b2814'}}/>
          <ScrollView key={String(choose)} contentContainerStyle={{paddingTop:6}}>
            {queue && !choose && <TrackDetails song={target}/>}
            <Page inline initial depth={choose?1:0}>
            {choose ? lists.map(l => entry('music',l.name,() => { void save(l.id) }, l.id)) : <>
              {entry('heart',liked ? '取消喜欢' : '喜欢',() => { void save('love') })}
              {entry('later','稍后播放',() => {
                addTempPlayList([{listId:LIST_IDS.PLAY_LATER,musicInfo:target}])
                close()
                toast('已加入播放队列')
              })}
              {entry('playlist','加入歌单',() => lists.length ? browse(true) : toast('请先在聆听页新建歌单'))}
            </>}
            </Page>
          </ScrollView>
        </View>
    </Sheet>}
  </MenuContext.Provider>
}
