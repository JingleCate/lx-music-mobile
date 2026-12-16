import { memo } from 'react'
import { Pressable, View } from 'react-native'
import { showPactModal } from '@/core/common'
import { releases, version } from '@/Chengyin/version'
import { useTheme } from '@/store/theme/hook'
import { openUrl } from '@/utils/tools'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import Section from '../components/Section'

const project = 'https://github.com/JingleCate/lx-music-mobile'
const upstream = 'https://github.com/lyswhut/lx-music-mobile'
const links = [
  ['项目主页', project],
  ['版本下载', releases],
  ['反馈问题', project + '/issues'],
  ['使用帮助', 'https://lyswhut.github.io/lx-music-doc/mobile/faq'],
  ['原项目', upstream],
  ['开源许可', project + '/blob/chengyin/LICENSE'],
  ['项目协议', upstream + '#项目协议'],
] as const

export default memo(() => {
  const theme = useTheme()
  return (
    <Section title="关于澄音">
      <View style={{ paddingVertical: 18, alignItems: 'center' }}>
        <Text size={24}>澄音</Text>
        <Text size={13} color={theme['c-font-label']}>{version}</Text>
      </View>
      {links.map(([label, url]) => (
        <Pressable key={label} accessibilityRole="link" onPress={() => { void openUrl(url) }}
          style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text>{label}</Text>
          <Icon name="chevron-right" size={16} color={theme['c-font-label']} />
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" onPress={() => { showPactModal() }} style={{ paddingVertical: 14 }}>
        <Text color={theme['c-primary-font-active']}>查看许可协议</Text>
      </Pressable>
      <Text size={12} color={theme['c-font-label']}>基于洛雪音乐助手移动版开发，感谢原作者与社区贡献者。</Text>
    </Section>
  )
})
