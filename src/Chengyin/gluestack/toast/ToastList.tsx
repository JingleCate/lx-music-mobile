import React from 'react'
import { View } from 'react-native'
import { ToastContext } from './ToastContext'

// One native screen per provider. Toasts are non-interactive and never grab focus.
export function ToastList() {
  const { toastInfo, visibleToasts, removeToast } = React.useContext(ToastContext)
  const items = toastInfo.bottom ?? []
  React.useEffect(() => {
    for (const item of items) if (!visibleToasts[item.id]) removeToast(item.id)
  }, [items, visibleToasts, removeToast])
  const latest = items.filter(item => visibleToasts[item.id]).slice(-1)[0]
  return latest ? <View pointerEvents="none" style={{position:'absolute', bottom:'20%', left:'7%', right:'7%', alignItems:'center', elevation:12}}>
    {latest.component}
  </View> : null
}
