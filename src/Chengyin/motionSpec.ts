import { Easing } from 'react-native'

// Material Components motion: shared axis, fade through, enter and exit.
// https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md
const standard = Easing.bezier(0.4, 0, 0.2, 1)
const decelerate = Easing.bezier(0, 0, 0.2, 1)
const accelerate = Easing.bezier(0.4, 0, 1, 1)
export const transitions = {
  axis: { duration: 300, easing: standard },
  sheet: { duration: 300, easing: decelerate },
  enter: { duration: 225, easing: decelerate },
  exit: { duration: 175, easing: accelerate },
  press: { duration: 125, easing: standard },
  release: { duration: 150, easing: decelerate },
} as const
