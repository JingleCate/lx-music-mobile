import { Linking } from 'react-native'
import { Navigation } from 'react-native-navigation'
import versionActions from '@/store/version/action'
import versionState, { type InitState } from '@/store/version/state'
import { saveIgnoreVersion } from '@/utils/data'
import { releases, version } from '@/Chengyin/version'
import { toast } from '@/utils/tools'

// Chengyin never offers the upstream application as an in-place APK update.
export const showModal = () => {
  void Linking.openURL(releases).catch(() => { toast('无法打开澄音发布页') })
}

export const hideModal = (componentId: string) => {
  if (!versionState.showModal) return
  versionActions.setVisibleModal(false)
  void Navigation.dismissOverlay(componentId)
}

export const checkUpdate = async() => {
  versionActions.setVersionInfo({ version, status: 'idle', isLatest: false, isUnknown: true, newVersion: null })
}

export const downloadUpdate = showModal
export const setIgnoreVersion = (ignored: InitState['ignoreVersion']) => {
  versionActions.setIgnoreVersion(ignored)
  saveIgnoreVersion(ignored)
}
