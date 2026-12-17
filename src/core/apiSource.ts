import { requests } from './player/requests'
// import { setUserApi as setUserApiAction } from '@renderer/utils/ipc'
import musicSdk from '@/utils/musicSdk'
// import apiSourceInfo from '@renderer/utils/musicSdk/api-source-info'
import { updateSetting } from './common'
import settingState from '@/store/setting/state'
import { destroyUserApi, setUserApi, setUserApiStatus } from './userApi'
let watchdog: ReturnType<typeof setTimeout> | undefined
let attempt = 0
const stopWatchdog = () => { clearTimeout(watchdog) }


export const setApiSource = (apiId: string) => {
  stopWatchdog()
  requests.invalidate()
  const current = ++attempt
  if (global.lx.apiInitPromise[1]) {
    global.lx.apiInitPromise[0] = new Promise(resolve => {
      global.lx.apiInitPromise[1] = false
      global.lx.apiInitPromise[2] = (result: boolean) => {
        global.lx.apiInitPromise[1] = true
        resolve(result)
      }
    })
  }
  if (/^user_api/.test(apiId)) {
    const fail = (message: string) => {
      if (current !== attempt) return
      stopWatchdog()
      setUserApiStatus(false, message)
      if (!global.lx.apiInitPromise[1]) global.lx.apiInitPromise[2](false)
    }
    watchdog = setTimeout(() => {
      if (!global.lx.apiInitPromise[1]) fail('初始化超时，请检查音源服务后重试')
    }, 20000)
    void global.lx.apiInitPromise[0].then(() => { if (attempt === current) stopWatchdog() })
    void setUserApi(apiId).catch(err => { fail(String(err.message ?? err)) })
  } else {
    // @ts-expect-error
    global.lx.qualityList = musicSdk.supportQuality[apiId] ?? {}
    global.lx.apis = {}
    destroyUserApi()
    if (!global.lx.apiInitPromise[1]) global.lx.apiInitPromise[2](true)
    // apiSource.value = apiId
    // void setUserApiAction(apiId)
  }

  if (apiId != settingState.setting['common.apiSource']) {
    updateSetting({ 'common.apiSource': apiId })
    global.state_event.apiSourceUpdated(apiId)
  }
}

