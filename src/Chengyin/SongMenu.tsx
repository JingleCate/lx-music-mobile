import { useState } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useMyList } from '@/store/list/hook'
import { useSettingValue } from '@/store/setting/hook'
import { addListMusics, getListMusics, removeListMusics } from '@/core/list'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { LIST_IDS } from '@/config/constant'
import { toast } from '@/utils/tools'
import { Label, row } from './Controls'
import Glyph from './Glyph'

type Song = LX.Music.MusicInfo
export default function SongMenu({ song, origin }: { song?: Song, origin?: { list: string, id: string } }) {
  const t = useTheme()
  const [target, select] = useState<Song>()
  const [liked, like] = useState(false)
  const [choose, browse] = useState(false)
  const [busy, wait] = useState(false)
  const lists = useMyList()
  const position = useSettingValue('list.addMusicLocationType')
  const close = () => { select(undefined); browse(false) }
  const open = async() => {
    try {
      const track = song ?? (origin && (await getListMusics(origin.list)).find(s => s.id === origin.id))
      if (!track) return toast('原歌单中已找不到这首歌')
      like((await getListMusics('love')).some(s => s.id === track.id))
      select(track)
    } catch { toast('无法读取歌曲') }
  }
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
        toast(id === 'love' ? '已加入我喜欢的音乐' : '已加入歌单')
      }
      close()
    } catch { toast('歌单更新失败') } finally { wait(false) }
  }
  const entry = (icon: string, title: string, action: () => void, key = icon) =>
    <Pressable key={key} disabled={busy} onPress={action} style={({ pressed }) => [row, { gap: 14, minHeight: 54, opacity: pressed ? 0.5 : 1 }]}>
      <Glyph name={icon} size={22} filled={icon === 'heart' && liked} color={icon === 'heart' && liked ? t['c-primary'] : t['c-font']} />
      <View style={{flex:1}}><Label>{title}</Label></View>
    </Pressable>
  return <>
    <Pressable accessibilityLabel="歌曲更多操作" accessibilityRole="button" style={({pressed}) => ({ width: 40, height: 46, alignItems:'center', justifyContent:'center', opacity:pressed ? 0.4 : 1 })}
      onPress={e => { e.stopPropagation(); void open() }}>
      <Glyph name="more" size={20} color={t['c-font-label']} />
    </Pressable>
    {target && <Modal transparent animationType="fade" onRequestClose={choose ? () => browse(false) : close}>
      <View style={{flex:1,backgroundColor:'#0006',alignItems:'center',justifyContent:'center'}}>
        <Pressable onPress={close} style={{position:'absolute',top:0,left:0,right:0,bottom:0}} />
        <View style={{width:'84%',maxWidth:380,maxHeight:'66%',backgroundColor:t['c-content-background'],borderRadius:22,paddingHorizontal:22,paddingVertical:14}}>
          <View style={[row,{minHeight:46}]}><View style={{flex:1}}><Label bold size={17}>{choose ? '加入歌单' : target.name}</Label></View>
            <Pressable accessibilityLabel="关闭" hitSlop={10} onPress={close}><Glyph name="x" size={22} color={t['c-font-label']} /></Pressable>
          </View>
          <ScrollView>
            {choose ? lists.filter(l => l.id !== 'love').map(l => entry('music',l.name,() => { void save(l.id) }, l.id)) : <>
              {entry('heart',liked ? '取消喜欢' : '喜欢',() => { void save('love') })}
              {entry('later','稍后播放',() => {
                addTempPlayList([{listId:LIST_IDS.PLAY_LATER,musicInfo:target}])
                close()
                toast('已加入播放队列')
              })}
              {entry('playlist','加入歌单',() => browse(true))}
            </>}
          </ScrollView>
        </View>
      </View>
    </Modal>}
  </>
}
