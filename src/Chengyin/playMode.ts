type Mode = LX.AppSetting['player.togglePlayMethod']

// Legacy settings can also restore linear playback or stop after one song.
export const playModes = {
  listLoop: { icon: 'repeat', label: '列表循环', next: 'random' },
  random: { icon: 'shuffle', label: '随机播放', next: 'singleLoop' },
  singleLoop: { icon: 'repeat-one', label: '单曲循环', next: 'listLoop' },
  list: { icon: 'layout-list', label: '顺序播放', next: 'listLoop' },
  none: { icon: 'circle-stop', label: '单曲播放', next: 'listLoop' },
} as const satisfies Record<Mode, { icon:string, label:string, next:Mode }>

export const modeOptions:[Mode,string][] = (['listLoop','singleLoop','random'] as const)
  .map(mode=>[mode,playModes[mode].label])

// Multiple taps can arrive before React renders the previous change.
export function cyclePlayMode(
  state:{setting:Pick<LX.AppSetting,'player.togglePlayMethod'>},
  update:(patch:Partial<LX.AppSetting>)=>void,
  notify:(message:string,id:string)=>void,
){
  const key='player.togglePlayMethod'
  update({[key]:playModes[state.setting[key]].next})
  notify(playModes[state.setting[key]].label,'play-mode')
}
