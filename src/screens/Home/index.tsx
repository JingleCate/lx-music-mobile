import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { Navigation } from 'react-native-navigation'
import { useTheme } from '@/store/theme/hook'
import { canvas } from '@/Chengyin/design'
import { ToastProvider } from '@/Chengyin/notice'
import { useEffect } from 'react'
import PageContent from '@/components/PageContent'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import Shell from '@/Chengyin/Shell'


interface Props {
  componentId: string
}


export default ({ componentId }: Props) => {
  const {isDark}=useTheme()
  useEffect(()=>{
    Navigation.mergeOptions(componentId,{navigationBar:{backgroundColor:canvas(isDark)}})
  },[componentId,isDark])
  useEffect(() => {
    setComponentId(COMPONENT_IDS.home, componentId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <PageContent>
      <GestureHandlerRootView style={{flex:1}}><ToastProvider><Shell /></ToastProvider></GestureHandlerRootView>
    </PageContent>
  )
}
