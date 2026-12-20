import { lockLyrics, sessionStatus } from '@/Chengyin/lockLyrics'
import settingState from '@/store/setting/state'
import { init as initLyricPlayer, toggleTranslation, toggleRoma, play, pause, stop, setLyric, setPlaybackRate } from '@/core/lyric'
import { updateSetting } from '@/core/common'
import { onDesktopLyricPositionChange, showDesktopLyric, onLyricLinePlay, showRemoteLyric } from '@/core/desktopLyric'
import playerState from '@/store/player/state'
import { updateNowPlayingTitles } from '@/plugins/player/utils'
import { setLastLyric } from '@/core/player/playInfo'

const updateRemoteLyric = async(lrc?: string) => {
  setLastLyric(lrc)
  if (lrc == null) {
    void updateNowPlayingTitles({
      title: playerState.musicInfo.name,
      artist: playerState.musicInfo.singer ?? '',
      album: playerState.musicInfo.album ?? '',
    })
  } else {
    void updateNowPlayingTitles({
      title: lrc,
      artist: `${playerState.musicInfo.name}${playerState.musicInfo.singer ? ` - ${playerState.musicInfo.singer}` : ''}`,
      album: playerState.musicInfo.album ?? '',
    })
  }
}

export default async(setting: LX.AppSetting) => {
  await initLyricPlayer()
  await Promise.all([
    setPlaybackRate(setting['player.playbackRate']),
    toggleTranslation(setting['player.isShowLyricTranslation']),
    toggleRoma(setting['player.isShowLyricRoma']),
  ])

  if (setting['desktopLyric.enable']) {
    showDesktopLyric().catch(() => {
      updateSetting({ 'desktopLyric.enable': false })
    })
  }
  if (setting['player.isShowBluetoothLyric']) {
    showRemoteLyric(true).catch(() => {
      updateSetting({ 'player.isShowBluetoothLyric': false })
    })
  }
  onDesktopLyricPositionChange(position => {
    updateSetting({
      'desktopLyric.position.x': position.x,
      'desktopLyric.position.y': position.y,
    })
  })
  onLyricLinePlay(({ text, extendedLyrics }) => {
    if (!text && !playerState.isPlay) {
      void updateRemoteLyric()
    } else {
      void updateRemoteLyric(text)
    }
  })


  // Publish the timeline once per change. The existing session supplies position and speed.
  let published=false
  let stopped=false
  let request=0
  const publish=(clear=false)=>{
    const settings=settingState.setting
    const song=playerState.musicInfo
    const enabled=settings['player.lockScreenLyrics']
    if(stopped && !clear)return
    if(!published && (clear || !enabled || !song.id))return
    const lyricInfo=clear || !enabled?'':lockLyrics(song,settings['player.isShowLyricTranslation'])
    published=!!lyricInfo
    const current=++request
    sessionStatus.message='发送中'
    void updateNowPlayingTitles({musicId:song.id??'',lyricInfo}).then(()=>{
      if(current===request)sessionStatus.message=!enabled?'已关闭':!lyricInfo?'已清除':lyricInfo.includes('"noLyric":true')?'暂无可用歌词':lyricInfo.includes('"rawLyric"')?'已提交逐字时间轴':'已提交逐行时间轴'
    }).catch(()=>{if(current===request)sessionStatus.message='提交失败'})
  }
  global.state_event.on('configUpdated',keys=>{
    if(keys.includes('player.lockScreenLyrics') || keys.includes('player.isShowLyricTranslation'))publish()
  })
  global.app_event.on('musicToggled',()=>{stopped=false;publish(true)})
  global.app_event.on('stop',()=>{stopped=true;publish(true)})
  global.app_event.on('lyricUpdated',()=>publish())
  global.app_event.on('play',()=>{stopped=false;if(!published && playerState.musicInfo.lrc)publish()})
  global.app_event.on('play', play)
  global.app_event.on('pause', pause)
  global.app_event.on('stop', stop)
  global.app_event.on('error', pause)
  global.app_event.on('musicToggled', stop)
  global.app_event.on('lyricUpdated', setLyric)
}
