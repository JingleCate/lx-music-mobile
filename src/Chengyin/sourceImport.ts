import { confirmDialog } from './prompts'
import { setApiSource } from '@/core/apiSource'
import { importUserApi } from '@/core/userApi'
import { readFile } from '@/utils/fs'
import { log } from '@/utils/log'
import { toast } from '@/utils/tools'


export const handleImportScript = async(script: string) => {
  await importUserApi(script).then(info => {
    void confirmDialog({
      title:'启用已导入的音源？', icon:'radio-outline',
      message:'「'+info.name+'」已保存。启用后，脚本可以访问网络。请确认来源可信后再启用。',
      cancelButtonText:'稍后', confirmButtonText:'启用',
    }).then(approved=>{if(approved)setApiSource(info.id)})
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
