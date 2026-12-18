import { validateLists } from '@/Chengyin/backup'
import { privateStorageDirectoryPath, readFile, writeFile, existsFile } from '@/utils/fs'
import { LIST_IDS } from '@/config/constant'
import { createList, getListMusics, overwriteList, overwriteListFull, overwriteListMusics } from '@/core/list'
import { filterMusicList, fixNewMusicInfoQuality, toNewMusicInfo } from '@/utils'
import { log } from '@/utils/log'
import { confirmDialog } from './prompts'
import { handleReadFile, handleSaveFile, toast } from '@/utils/tools'
import listState from '@/store/list/state'


const getAllLists = async() => {
  const lists = []
  lists.push(await getListMusics(listState.defaultList.id).then(musics => ({ ...listState.defaultList, list: musics })))
  lists.push(await getListMusics(listState.loveList.id).then(musics => ({ ...listState.loveList, list: musics })))

  for await (const list of listState.userList) {
    lists.push(await getListMusics(list.id).then(musics => ({ ...list, list: musics })))
  }

  return lists
}

type Snapshot = { saved: number, lists: Awaited<ReturnType<typeof getAllLists>> }
const pathOf = (slot: number) => privateStorageDirectoryPath + '/chengyin-restore-' + slot + '.json'

const readSnapshot = async(slot: number) => {
  const path = pathOf(slot)
  if (!await existsFile(path)) return null
  const raw = await readFile(path)
  try {
    const data = JSON.parse(raw) as Snapshot
    validateLists(data.lists)
    if (!Number.isSafeInteger(data.saved) || data.lists[0]?.id !== LIST_IDS.DEFAULT || data.lists[1]?.id !== LIST_IDS.LOVE) return null
    return { ...data, slot }
  } catch { return null }
}

const latest = async() => {
  const [a, b] = await Promise.all([readSnapshot(0), readSnapshot(1)])
  return a && (!b || a.saved > b.saved) ? a : b
}

export const snapshotInfo = async() => {
  const data=await latest()
  return data ? {saved:data.saved,count:data.lists.length,tracks:data.lists.reduce((sum,list)=>sum+list.list.length,0)} : null
}
export const snapshot = async() => {
  const old = await latest()
  const slot = old?.slot === 0 ? 1 : 0
  const saved = Math.max(Date.now(), (old?.saved ?? 0) + 1)
  const raw = JSON.stringify({ saved, lists: await getAllLists() })
  await writeFile(pathOf(slot), raw)
  if ((await readSnapshot(slot))?.saved !== saved) throw new Error('快照校验失败')
}

let pending = false
export const restoreSnapshot = async() => {
  if (pending) return
  pending = true
  try {
    const data = await latest()
    if (!data) return toast('暂无可恢复的歌单')
    if (!await confirmDialog({
      title:'恢复本机备份？', icon:'refresh-cw', danger:true,
      message: '恢复 ' + new Date(data.saved).toLocaleString() + ' 的歌单？当前歌单会先自动备份。',
      cancelButtonText: '取消', confirmButtonText: '恢复',
    })) return
    await snapshot()
    const [defaults, favorites, ...custom] = data.lists
    await overwriteListFull({ defaultList: defaults.list, loveList: favorites.list, userList: custom as LX.List.UserListInfoFull[] })
    toast('已恢复歌单')
  } catch (err) {
    log.error(err)
    toast('恢复失败，请检查存储空间')
  } finally { pending = false }
}

const importOldListData = async(lists: any[]) => {
  const allLists = await getAllLists()
  for (const list of lists) {
    const targetList = allLists.find(l => l.id == list.id)
    if (targetList) {
      targetList.list = filterMusicList((list.list as any[]).map(m => toNewMusicInfo(m)))
    } else {
      const listInfo = {
        name: list.name,
        id: list.id,
        list: filterMusicList((list.list as any[]).map(m => toNewMusicInfo(m))),
        source: list.source,
        sourceListId: list.sourceListId,
        locationUpdateTime: list.locationUpdateTime ?? null,
      }
      allLists.push(listInfo as LX.List.UserListInfoFull)
    }
  }
  const defaultList = allLists.shift()!.list
  const loveList = allLists.shift()!.list
  await snapshot()
  await overwriteListFull({ defaultList, loveList, userList: allLists as LX.List.UserListInfoFull[] })
}
const importNewListData = async(lists: Array<LX.List.MyDefaultListInfoFull | LX.List.MyLoveListInfoFull | LX.List.UserListInfoFull>) => {
  const allLists = await getAllLists()
  for (const list of lists) {
    const targetList = allLists.find(l => l.id == list.id)
    if (targetList) {
      targetList.list = filterMusicList(list.list).map(m => fixNewMusicInfoQuality(m))
    } else {
      const data = {
        name: list.name,
        id: list.id,
        list: filterMusicList(list.list).map(m => fixNewMusicInfoQuality(m)),
        source: (list as LX.List.UserListInfoFull).source,
        sourceListId: (list as LX.List.UserListInfoFull).sourceListId,
        locationUpdateTime: (list as LX.List.UserListInfoFull).locationUpdateTime ?? null,
      }
      allLists.push(data as LX.List.UserListInfoFull)
    }
  }
  const defaultList = allLists.shift()!.list
  const loveList = allLists.shift()!.list
  await snapshot()
  await overwriteListFull({ defaultList, loveList, userList: allLists as LX.List.UserListInfoFull[] })
}

/**
 * 导入单个列表
 * @param listData
 * @param position
 * @returns
 */
const importPart = async(listData: LX.ConfigFile.MyListInfoPart['data'], position: number = listState.userList.length) => {
  validateLists([listData])
  const targetList = listState.allList.find(l => l.id === listData.id)
  if (targetList) {
    const confirm = await confirmDialog({
      title:'发现相同编号的歌单', danger:true,
      message:'导入「'+listData.name+'」时，是否覆盖「'+targetList.name+'」？也可以保留原歌单，另存为新歌单。',
      cancelButtonText:'另存为新歌单', confirmButtonText:'覆盖',
    })
    if (confirm === undefined) return
    if (confirm) {
      listData.name = targetList.name
      await snapshot()
      await overwriteList(listData).then(() => {
        toast(global.i18n.t('setting_backup_part_import_list_tip_success'))
      }).catch((err) => {
        log.error(err)
        toast(global.i18n.t('setting_backup_part_import_list_tip_error'))
      })
      return
    }
    listData.id += `__${Date.now()}`
  }
  const userList = listData as LX.List.UserListInfoFull
  await createList({
    name: userList.name,
    id: userList.id,
    list: userList.list,
    source: userList.source,
    sourceListId: userList.sourceListId,
    position: Math.max(position, -1),
  }).then(() => {
    toast(global.i18n.t('setting_backup_part_import_list_tip_success'))
  }).catch((err) => {
    log.error(err)
    toast(global.i18n.t('setting_backup_part_import_list_tip_error'))
  })
}

export const handleImportListPart = async(data: LX.ConfigFile.MyListInfoPart['data'], position: number) => {
  if (pending) return
  pending = true
  try {
    await importPart(data, position)
  } finally { pending = false }
}

const showConfirm = async() => {
  return confirmDialog({
    title:'导入歌单？', icon:'download-outline',
    message:'编号相同的歌单会被覆盖。导入前将自动备份当前歌单。',
    cancelButtonText:'取消', confirmButtonText:'导入',
  })
}
const importPlayList = async(path: string) => {
  let configData: any
  try {
    configData = await handleReadFile(path)
  } catch (error: any) {
    log.error(error.stack)
    throw error
  }

  switch (configData.type) {
    case 'defautlList': // 兼容0.6.2及以前版本的列表数据
      if (!await showConfirm()) return true
      await snapshot()
      await overwriteListMusics(LIST_IDS.DEFAULT, filterMusicList((configData.data as LX.List.MyDefaultListInfoFull).list.map(m => toNewMusicInfo(m))))
      break
    case 'playList':
      validateLists(configData.data, true)
      if (!await showConfirm()) return true
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      await importOldListData(configData.data)
      break
    case 'playList_v2':
      validateLists(configData.data)
      if (!await showConfirm()) return true
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      await importNewListData(configData.data)
      break
    case 'allData':
      if (!configData.defaultList) validateLists(configData.playList, true)
      if (!await showConfirm()) return true
      if (configData.defaultList) await snapshot()
      // 兼容0.6.2及以前版本的列表数据
      if (configData.defaultList) await overwriteListMusics(LIST_IDS.DEFAULT, filterMusicList((configData.defaultList as LX.List.MyDefaultListInfoFull).list.map(m => toNewMusicInfo(m))))
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      else await importOldListData(configData.playList)
      break
    case 'allData_v2':
      validateLists(configData.playList)
      if (!await showConfirm()) return true
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      await importNewListData(configData.playList)
      break
    case 'playListPart':
      validateLists([configData.data], true)
      configData.data.list = filterMusicList((configData.data as LX.ConfigFile.MyListInfoPart['data']).list.map(m => toNewMusicInfo(m)))
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      await importPart(configData.data)
      return true
    case 'playListPart_v2':
      validateLists([configData.data])
      configData.data.list = filterMusicList((configData.data as LX.ConfigFile.MyListInfoPart['data']).list).map(m => fixNewMusicInfoQuality(m))
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      await importPart(configData.data)
      return true
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    default:
      toast('不支持此文件，请选择歌单备份文件')
      return true
  }
}

export const handleImportList = (path: string) => {
  if (pending) return
  pending = true
  toast(global.i18n.t('setting_backup_part_import_list_tip_unzip'))
  return importPlayList(path).then((skipTip) => {
    if (skipTip) return
    toast(global.i18n.t('setting_backup_part_import_list_tip_success'))
  }).catch((err) => {
    log.error(err)
    toast(global.i18n.t('setting_backup_part_import_list_tip_error'))
  }).finally(() => { pending = false })
}


const exportAllList = async(path: string) => {
  const data = JSON.parse(JSON.stringify({
    type: 'playList_v2',
    data: await getAllLists(),
  }))

  await handleSaveFile(path + '/chengyin_' + Date.now() + '.lxmc', data)
}
export const handleExportList = (path: string) => {
  if (pending) return
  pending = true
  toast(global.i18n.t('setting_backup_part_export_list_tip_zip'))
  return exportAllList(path).then(() => {
    toast(global.i18n.t('setting_backup_part_export_list_tip_success'))
  }).catch((err: any) => {
    log.error(err.message)
    toast(global.i18n.t('setting_backup_part_export_list_tip_failed') + ': ' + (err.message as string))
  }).finally(() => { pending = false })
}
