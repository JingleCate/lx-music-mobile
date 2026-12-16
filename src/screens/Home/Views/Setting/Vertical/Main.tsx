import Appearance from '@/Chengyin/Appearance'
import { version } from '@/Chengyin/version'
import { useBackHandler } from '@/utils/hooks/useBackHandler'
import commonState from '@/store/common/state'
import { Pressable, ScrollView } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { memo, useRef, useState, useCallback } from 'react'
import { FlatList, View, type FlatListProps } from 'react-native'

import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import Input from '@/components/common/Input'
import Text from '@/components/common/Text'
import Basic from '../settings/Basic'
import Player from '../settings/Player'
import LyricDesktop from '../settings/LyricDesktop'
import Search from '../settings/Search'
import List from '../settings/List'
import Sync from '../settings/Sync'
import Backup from '../settings/Backup'
import Other from '../settings/Other'
import About from '../settings/About'
import { createStyle } from '@/utils/tools'
import { SETTING_SCREENS, type SettingScreenIds } from '../Main'

type FlatListType = FlatListProps<SettingScreenIds>


const labels = {
  basic: [
    'setting_basic',
    'setting_basic_theme',
    'setting_basic_theme_auto_theme',
    'setting_basic_theme_dynamic_bg',
    'setting_basic_theme_font_shadow',
    'setting_basic_lang',
    'setting_basic_source',
    'setting_basic_font_size',
    'setting_basic_sourcename',
    'setting_basic_share_type',
    'setting_basic_auto_hide_play_bar',
    'setting_basic_home_page_scroll',
    'setting_basic_allow_progress_bar_seek',
    'setting_basic_drawer_layout_position',
    'setting_basic_startup_auto_play',
    'setting_basic_startup_push_play_detail_screen',
  ],
  player: [
    'setting_player',
    'setting_player_save_play_time',
    'setting_play_play_quality',
    'setting_play_audio_offload',
    'setting_play_cache_size',
    'setting_play_auto_clean_played_list',
    'setting_play_show_bluetooth_lyric',
    'setting_play_show_bluetooth_full_lyric',
    'setting_play_show_notification_image',
    'setting_play_show_roma',
    'setting_play_show_translation',
    'setting_play_s2t',
  ],
  lyric_desktop: [
    'setting_lyric_desktop',
    'setting_lyric_desktop_lock',
    'setting_lyric_desktop_text_size',
    'setting_lyric_desktop_single_line',
    'setting_lyric_desktop_text_opacity',
    'setting_lyric_desktop_theme',
    'setting_lyric_desktop_toggle_anima',
    'setting_lyric_desktop_text_x',
    'setting_lyric_desktop_text_y',
  ],
  search: [
    'setting_search',
    'setting_search_show_history_search',
    'setting_search_show_hot_search',
  ],
  list: [
    'setting_list',
    'setting_list_show_album_name',
    'setting_list_add_music_location_type',
  ],
  sync: [
    'setting_sync',
    'setting_sync_host_label',
    'setting_sync_port_label',
    'setting_sync_history_title',
    'setting_sync_code_label',
  ],
  backup: [
    'setting_backup',
    'setting_backup_all_export',
    'setting_backup_all_import',
    'setting_backup_part_import_list',
    'setting_backup_part_export_list',
    'setting_backup_part_import_setting',
    'setting_backup_part_export_setting',
  ],
  other: [
    'setting_other',
    'setting__other_dislike_list',
    'setting__other_resource_cache',
    'setting__other_meta_cache',
    'setting_other_log_sync_log',
    'setting_other_log_user_api_log',
  ],
  version: [
    'setting_version',
    'setting_version_show_ver_modal',
  ],
  about: [
    'setting_about',
  ],
} as const

const styles = createStyle({
  root: { flex: 1 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    marginHorizontal: 14,
    paddingHorizontal: 12,
    marginVertical: 6,
    borderRadius: 18,
  },
  content: {
    paddingLeft: 15,
    paddingRight: 15,
    paddingTop: 15,
    paddingBottom: 15,
    flex: 0,
  },
})

const ListItem = memo(({
  id,
}: { id: SettingScreenIds }) => {
  switch (id) {
    case 'player': return <Player />
    case 'lyric_desktop': return <LyricDesktop />
    case 'search': return <Search />
    case 'list': return <List />
    case 'sync': return <Sync />
    case 'backup': return <Backup />
    case 'other': return <Other />
    case 'version': return <About />
    case 'about': return <About />
    case 'basic': return <Basic />
  }
}, () => true)

export default () => {
  const theme = useTheme()
  const t = useI18n()
  const [detail, setDetail] = useState<SettingScreenIds | null>(null)
  useBackHandler(useCallback(() => {
    if (!detail || commonState.navActiveId !== 'nav_setting' || Object.keys(commonState.componentIds).length !== 1) return false
    setDetail(null)
    return true
  }, [detail]))
  const [query, setQuery] = useState('')
  const list = useRef<FlatList<SettingScreenIds>>(null)
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const sections = words.length ? SETTING_SCREENS.filter(id => {
    const text = labels[id].map(key => t(key)).join(' ').toLowerCase() + (id === 'basic' ? ' 主题色 外观 封面取色 减少动效' : '')
    return words.every(word => text.includes(word))
  }) : SETTING_SCREENS
  const change = (value: string) => {
    setQuery(value)
    list.current?.scrollToOffset({ offset: 0, animated: false })
  }
  const renderItem: FlatListType['renderItem'] = ({ item }) => {
    if (!words.length && (item === 'backup' || item === 'version')) return null
    const title = item === 'sync' ? '同步与备份' : item === 'about' ? '关于澄音' : t(`setting_${item}`)
    return (
      <Pressable accessibilityRole="button" onPress={() => { setDetail(item) }}
        style={{ flexDirection: 'row', minHeight: 54, alignItems: 'center', paddingHorizontal: 14, backgroundColor: theme['c-content-background'], borderRadius: 14, marginBottom: 6 }}>
        <Text style={{ flex: 1 }}>{title}</Text>
        {item === 'about' ? <Text size={13} color={theme['c-font-label']}>{version}</Text> : null}
        <Icon name="chevron-right" size={16} color={theme['c-font-label']} />
      </Pressable>
    )
  }
  const getkey: FlatListType['keyExtractor'] = item => item

  if (detail) {
    return (
      <View style={styles.root}>
        <Pressable accessibilityRole="button" onPress={() => { setDetail(null) }}
          style={{ flexDirection: 'row', minHeight: 48, alignItems: 'center', paddingHorizontal: 14 }}>
          <Icon name="chevron-left" size={18} color={theme['c-primary']} /><Text color={theme['c-primary']}>返回设置</Text>
        </Pressable>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {detail === 'basic' && words.length ? <Appearance /> : null}
          <ListItem id={detail} />
          {detail === 'sync' ? <Backup /> : null}

        </ScrollView>
      </View>
    )
  }
  return (
    <View style={styles.root}>
      <View style={{ ...styles.field, backgroundColor: theme['c-primary-alpha-900'] }}>
        <Input value={query} onChangeText={change} clearBtn={query.length > 0}
          placeholder={t('nav_search') + ' · ' + t('nav_setting')}
          accessibilityLabel={t('nav_search') + ' · ' + t('nav_setting')}
          style={{ height: 44 }} size={16} returnKeyType="done" />
        {words.length > 0 ? <Text size={13} color={theme['c-font-label']}>{sections.length} / {SETTING_SCREENS.length}</Text> : null}
      </View>
      <FlatList
        ref={list}
        ListHeaderComponent={!words.length ? <Appearance /> : null}
        data={sections}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={renderItem}
        keyExtractor={getkey}
        contentContainerStyle={styles.content}
        ListEmptyComponent={<Text color={theme['c-font-label']}>{t('no_item')}</Text>}
        maxToRenderPerBatch={2}
        windowSize={2}
        initialNumToRender={1}
      />
    </View>
  )
}
