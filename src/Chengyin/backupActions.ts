import { readLibrary, saveLibrary, platforms, type Model } from './library'
export type Scope='all'|'lists'|'saved'|'recent'|'preferences'
function checked(value:Model){
  if(!value || !platforms.some(([id])=>id===value.platform) ||
    !Array.isArray(value.recent) || !Array.isArray(value.order) || !Array.isArray(value.pinned) ||
    ![value.motion,value.tint,value.grid].every(v=>typeof v==='boolean') ||
    !Array.isArray(value.saved??[]) || value.saved?.some(item=>!item || !platforms.some(([id])=>id===item.source) || !item.id || typeof item.name!=='string') ||
    value.recent.some(item=>!item || typeof item.id!=='string'||typeof item.list!=='string'||typeof item.name!=='string'||typeof item.singer!=='string'||(item.song && !item.song.meta)))throw Error('资料格式错误')
  const {recent,order,pinned,saved=[],platform,motion,tint,grid,album,duration,accent,hotSearch,updateChannel}=value
  if(accent!==undefined && (!Number.isInteger(accent)||accent<0||accent>5))throw Error('主题数据错误')
  return {recent:recent.filter(it=>it.list!=='default').slice(0,100),order,pinned,saved,platform,motion,tint,grid,album,duration,accent,hotSearch,updateChannel}
}
import { NativeModules } from 'react-native'
import { copyFile, CachesDirectoryPath, unlink } from 'react-native-fs'
import { validateLists } from '@/Chengyin/backup'
import { privateStorageDirectoryPath, readFile, writeFile, existsFile } from '@/utils/fs'
import { LIST_IDS } from '@/config/constant'
import { createList, getListMusics, overwriteList, overwriteListFull } from '@/core/list'
import { filterMusicList, fixNewMusicInfoQuality, toNewMusicInfo } from '@/utils'
import { log } from '@/utils/log'
import { confirmDialog } from './prompts'
import { handleReadFile, handleSaveFile, toast } from '@/utils/tools'
import listState from '@/store/list/state'


const getAllLists = async() => {
  const lists = []
  lists.push({ ...listState.defaultList,list:[] as LX.Music.MusicInfo[] })
  lists.push(await getListMusics(listState.loveList.id).then(musics => ({ ...listState.loveList, list: musics })))

  for await (const list of listState.userList) {
    lists.push(await getListMusics(list.id).then(musics => ({ ...list, list: musics })))
  }

  return lists
}

type Snapshot = { saved: number, library?:Model, lists: Awaited<ReturnType<typeof getAllLists>> }
const pathOf = (slot: number) => privateStorageDirectoryPath + '/chengyin-restore-' + slot + '.json'

const readSnapshot = async(slot: number) => {
  const path = pathOf(slot)
  if (!await existsFile(path)) return null
  const raw = await readFile(path)
  try {
    const data = JSON.parse(raw) as Snapshot
    validateLists(data.lists)
    if (!Number.isSafeInteger(data.saved) || data.lists[0]?.id !== LIST_IDS.DEFAULT || data.lists[1]?.id !== LIST_IDS.LOVE) return null
    if(data.library)checked(data.library)
    data.lists[0].list=[]
    return { ...data, slot }
  } catch { return null }
}

const latest = async() => {
  const [a, b] = await Promise.all([readSnapshot(0), readSnapshot(1)])
  return a && (!b || a.saved > b.saved) ? a : b
}

export const snapshotInfo = async() => {
  const data=await latest()
  return data ? {saved:data.saved,count:data.lists.length-1,tracks:data.lists.reduce((sum,list)=>sum+list.list.length,0)} : null
}
export const snapshot = async() => {
  const old = await latest()
  const slot = old?.slot === 0 ? 1 : 0
  const saved = Math.max(Date.now(), (old?.saved ?? 0) + 1)
  const raw = JSON.stringify({ saved, library:await readLibrary(),lists: await getAllLists() })
  await writeFile(pathOf(slot), raw)
  if ((await readSnapshot(slot))?.saved !== saved) throw new Error('快照校验失败')
}

let pending = false
async function restore(data:Snapshot,scope:Scope){
  validateLists(data.lists)
  if(data.lists[0]?.id!=='default'||data.lists[1]?.id!=='love')throw Error('歌单顺序错误')
  const library=data.library && checked(data.library)
  if(!library && scope!=='lists' && scope!=='all')return toast('此备份仅包含歌单')
  await snapshot()
  if(scope==='all'||scope==='lists'){
    const [,favorites,...custom]=data.lists
    await overwriteListFull({defaultList:[],loveList:favorites.list,userList:custom as LX.List.UserListInfoFull[]})
  }
  if(library && scope!=='lists'){
    const {saved,recent,...preferences}=library
    await saveLibrary(()=>scope==='saved'?{saved}:scope==='recent'?{recent}:scope==='preferences'?preferences:library)
  }
  toast('已恢复所选内容')
}
export const restoreSnapshot = async(scope:Scope='all') => {
  if (pending) return
  pending = true
  try {
    const data = await latest()
    if (!data) return toast('暂无可恢复的歌单')
    if (!await confirmDialog({
      title:'恢复本机备份？', icon:'refresh-cw', danger:true,
      message: '恢复 ' + new Date(data.saved).toLocaleString() + ' 的所选内容？当前数据会先自动备份。',
      cancelButtonText: '取消', confirmButtonText: '恢复',
    })) return
    await restore(data,scope)
  } catch (err) {
    log.error(err)
    toast('恢复失败，请检查存储空间')
  } finally { pending = false }
}

const importOldListData = async(lists: any[]) => {
  const allLists = await getAllLists()
  for (const list of lists) {
    if(list.id===LIST_IDS.DEFAULT)continue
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
    if(list.id===LIST_IDS.DEFAULT)continue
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
  if(listData.id===LIST_IDS.DEFAULT)return toast('已跳过旧版收藏')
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
    title:'导入所选内容？', icon:'download-outline',
    message:'澄音备份将替换所选范围内的数据，旧格式歌单按编号合并。导入前将自动备份。',
    cancelButtonText:'取消', confirmButtonText:'导入',
  })
}
const importPlayList = async(path: string,scope:Scope) => {
  let configData: any
  try {
    configData = await handleReadFile(path)
  } catch (error: any) {
    log.error(error.stack)
    throw error
  }

  if(scope!=='all' && scope!=='lists' && configData.type!=='chengyin_v1'){
    toast('此文件仅包含歌单')
    return true
  }
  switch (configData.type) {
    case 'chengyin_v1':
      if(await showConfirm())await restore(configData.data,scope)
      return true
    case 'defautlList':
      toast('已跳过旧版收藏')
      return true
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
      validateLists(configData.playList,true)
      if(!await showConfirm())return true
      await importOldListData(configData.playList)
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

export const handleImportList = (path: string,scope:Scope="all") => {
  if (pending) return
  pending = true
  toast(global.i18n.t('setting_backup_part_import_list_tip_unzip'))
  return importPlayList(path,scope).then((skipTip) => {
    if (skipTip) return
    toast(global.i18n.t('setting_backup_part_import_list_tip_success'))
  }).catch((err) => {
    log.error(err)
    toast(global.i18n.t('setting_backup_part_import_list_tip_error'))
  }).finally(() => { pending = false })
}


export const handleExportList = async(full=false) => {
  if (pending) return
  pending = true
  const archive = CachesDirectoryPath + '/chengyin-export.lxmc'
  try {
    await handleSaveFile(archive,full?{type:'chengyin_v1',data:{saved:Date.now(),library:await readLibrary(),lists:await getAllLists()}}:{ type: 'playList_v2', data: await getAllLists() })
    const uri: string | null = await NativeModules.UtilsModule.createPlaylistDocument()
    if (!uri) return
    await copyFile(archive, uri)
    toast(full?'澄音备份已导出':'歌单已导出')
  } catch (error) {
    log.error(error)
    toast('导出失败，请检查保存位置和可用空间')
  } finally {
    await unlink(archive).catch(() => {})
    pending = false
  }
}
