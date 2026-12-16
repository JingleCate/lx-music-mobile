import Appearance from '@/Chengyin/Appearance'
import { useHorizontalMode } from '@/utils/hooks'
import { memo } from 'react'

// import Section from '../../components/Section'
import Theme from './Theme'
import IsHideBgDark from './IsHideBgDark'
import IsDynamicBg from './IsDynamicBg'
import IsFontShadow from './IsFontShadow'
// import { useI18n } from '@/lang/i18n'

export default memo(() => {
  const horizontal = useHorizontalMode()
  return (
    <>
      {horizontal ? <Appearance /> : null}
      <Theme />
      <IsHideBgDark />
      <IsDynamicBg />
      <IsFontShadow />
    </>
  )
})
