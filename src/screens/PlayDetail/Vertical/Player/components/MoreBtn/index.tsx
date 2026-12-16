import QueueButton from '@/Chengyin/QueueButton'
import { View } from 'react-native'
import { createStyle } from '@/utils/tools'
import TimeoutExitBtn from './TimeoutExitBtn'
import PlayModeBtn from './PlayModeBtn'
import MusicAddBtn from './MusicAddBtn'
import DesktopLyricBtn from './DesktopLyricBtn'
import CommentBtn from './CommentBtn'

export default () => {
  return (
    <View style={styles.container}>
      <TimeoutExitBtn />
      <DesktopLyricBtn />
      <PlayModeBtn />
      <MusicAddBtn />
      <CommentBtn />
      <QueueButton />
    </View>
  )
}


const styles = createStyle({
  container: {
    // flexShrink: 0,
    // flexGrow: 0,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    // backgroundColor: 'rgba(0,0,0,0.1)',
  },
})
