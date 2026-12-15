import { memo } from 'react'
import { View } from 'react-native'
import Section from '../components/Section'
import Button from '../components/Button'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { showModal } from '@/core/version'
import { version } from '@/Chengyin/version'

export default memo(() => {
  const t = useI18n()
  return (
    <Section title={t('setting_version')}>
      <Text size={18}>澄音 v{version}</Text>
      <Text style={{ marginVertical: 10 }} size={14}>基于 LX Music 的独立测试版。请先备份歌单，再按发布说明升级。</Text>
      <View style={{ flexDirection: 'row' }}>
        <Button onPress={showModal}>查看澄音 Releases</Button>
      </View>
    </Section>
  )
})
