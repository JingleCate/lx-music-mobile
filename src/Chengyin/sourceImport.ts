import { Alert } from 'react-native'
import { setApiSource } from '@/core/apiSource'
import { importUserApi } from '@/core/userApi'
import { readFile } from '@/utils/fs'
import { log } from '@/utils/log'
import { toast } from '@/utils/tools'


export const handleImportScript = async(script: string) => {
  await importUserApi(script).then(info => {
    Alert.alert('已导入 ' + info.name, '启用后脚本可以访问网络。请确认来源可信。', [
      { text: '稍后', style: 'cancel' },
      { text: '启用', onPress: () => { setApiSource(info.id) } },
    ])
  }).catch((error: any) => {
    log.error(error.stack)
    toast(global.i18n.t('user_api_import_failed_tip', { message: error.message }), 'long')
  })
}

export const handleImportLocalFile = (path: string) => {
  // toast(global.i18n.t('setting_backup_part_import_list_tip_unzip'))
  return readFile(path).then(async script => {
    if (script == null) throw new Error('无法读取音源文件')
    await handleImportScript(script)
  }).catch((error: any) => {
    toast(global.i18n.t('user_api_import_failed_tip', { message: error.message }), 'long')
  })
}
