import React, { useState } from 'react'
import { Modal } from 'react-native'
export { mergeRefs } from './common/mergeRefs'
export { createContext } from './common/createContext'
export { composeEventHandlers } from './common/composeEventHandlers'
export { useControllableState } from './hooks/use-controllable-state'
export { useKeyboardBottomInset } from './hooks/use-keyboard-bottom-inset'

// Android adapters for the subset of gluestack state used by Chengyin.
interface Flags { isDisabled?: boolean, isInvalid?: boolean, isReadOnly?: boolean, isRequired?: boolean }
const Form = React.createContext<Flags>({})
export const useFormControlContext = () => React.useContext(Form)
export const useFormControl = (props: Flags & { id?: string }) => ({ ...useFormControlContext(), ...props })

export function useToggleState({defaultSelected}: { defaultSelected: boolean }) {
  const [isSelected, set] = useState(defaultSelected)
  return { isSelected, toggle: () => set(old => !old) }
}
export function usePress({isDisabled}: Flags) {
  const [pressed, set] = useState(false)
  return { isPressed: !isDisabled && pressed, pressProps: {
    onPressIn: () => set(true), onPressOut: () => set(false),
  } }
}
export function useHover(_props?: object, _ref?: unknown) {
  const [isHovered, set] = useState(false)
  return { isHovered, hoverProps: { onHoverIn: () => set(true), onHoverOut: () => set(false) } }
}
export function useFocus() {
  const [isFocused, set] = useState(false)
  return { isFocused, focusProps: { onFocus: () => set(true), onBlur: () => set(false) } }
}
export function useFocusRing() {
  const { isFocused, focusProps } = useFocus()
  return { isFocusVisible: isFocused, focusProps }
}
export function Overlay({ children, isOpen, onRequestClose, isKeyboardDismissable, animationPreset }: React.PropsWithChildren<{
  isOpen: boolean, onRequestClose: () => void, isKeyboardDismissable: boolean,
  animationPreset: 'fade' | 'slide' | 'none', useRNModal?: boolean
}>) {
  return <Modal transparent statusBarTranslucent visible={isOpen} animationType={animationPreset}
    onRequestClose={() => { if (isKeyboardDismissable) onRequestClose() }}>{children}</Modal>
}
