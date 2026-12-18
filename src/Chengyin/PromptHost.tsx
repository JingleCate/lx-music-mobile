import { useSyncExternalStore } from 'react'
import { View } from 'react-native'
import { subscribe, current } from './prompts'
import { Dialog, DialogButton } from './ui'
import { Label, row } from './Controls'

export default function PromptHost() {
  const p=useSyncExternalStore(subscribe,current)
  if(!p) return null
  return <Dialog visible title={p.title??'确认导入'} icon={p.icon??'folder'} danger={p.danger}
    dismiss={()=>{p.finish(undefined)}}>
    <Label lines={0}>{p.message}</Label>
    <View style={[row,{gap:10}]}>
      {!p.single && <DialogButton label={p.cancelButtonText??'取消'} press={()=>p.finish(false)}/>}
      <DialogButton primary danger={p.danger} label={p.confirmButtonText??'继续'} press={()=>p.finish(true)}/>
    </View>
  </Dialog>
}
