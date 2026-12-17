import { useMemo, useRef, useState } from 'react'
import { Animated, PanResponder } from 'react-native'
import { pop } from '@/navigation'

export function useDismiss(componentId: string, height: number, motion: boolean) {
  const [offset] = useState(() => new Animated.Value(0))
  const closing = useRef(false)
  return useMemo(() => {
    const reset = () => {
      if (!motion) return offset.setValue(0)
      Animated.spring(offset, { toValue: 0, useNativeDriver: true, overshootClamping: true, speed: 22 }).start()
    }
    const close = () => {
      if (closing.current) return
      closing.current = true
      void pop(componentId).catch(() => { closing.current = false; reset() })
    }
    const drag = PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        !closing.current && g.numberActiveTouches === 1 && g.dy > 12 && g.dy > Math.abs(g.dx) * 1.6,
      onPanResponderGrant: () => offset.stopAnimation(),
      onPanResponderMove: (_, g) => { if (motion) offset.setValue(Math.max(0, g.dy)) },
      onPanResponderRelease: (_, g) => {
        if (g.dy > Math.min(130, height * 0.18) || (g.dy > 34 && g.vy > 0.9)) close()
        else reset()
      },
      onPanResponderTerminate: reset,
    })
    return { offset, close, handlers: drag.panHandlers }
  }, [componentId, height, motion, offset])
}
