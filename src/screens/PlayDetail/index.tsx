import { ToastProvider } from '@/Chengyin/notice'
import { useEffect } from 'react'
// import { View, StyleSheet } from 'react-native'

import Player from '@/Chengyin/Player'
import PageContent from '@/components/PageContent'
import StatusBar from '@/components/common/StatusBar'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'

export default ({ componentId }: { componentId: string }) => {

  useEffect(() => {
    setComponentId(COMPONENT_IDS.playDetail, componentId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <PageContent>
      <StatusBar />
      <ToastProvider><Player componentId={componentId} /></ToastProvider>
    </PageContent>
  )
}
