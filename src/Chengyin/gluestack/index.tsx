import React, { forwardRef } from 'react'
import { Pressable, Switch, TextInput, View, type PressableProps, type TextInputProps } from 'react-native'
import { Button as button } from './button/Button'
import { createSwitch } from './switch'
import { InputGroup } from './input/InputGroup'
import { Input } from './input/Input'
import modal from './modal/Modal'

// The upstream creators emit state attributes for CSS. Keep those off Android views.
function nativeRoot<P extends object>(Root: React.ComponentType<P>) {
  return forwardRef<unknown, P>((props, ref) => {
    const clean = { ...props } as Record<string, unknown>
    for (const key of Object.keys(clean)) {
      if (key === 'states' || key === 'dataSet' || key.startsWith('data-')) delete clean[key]
    }
    if (clean.accessibilityRole) delete clean.role
    return <Root {...(clean as P)} ref={ref} />
  })
}

const NativeButton = button(nativeRoot(Pressable))
export function Button({disabled, children, ...props}: PressableProps) {
  return <NativeButton {...props} isDisabled={!!disabled} disabled={disabled}>
    {typeof children === 'function' ? ({ pressed }) => children({ pressed: !!pressed }) : children}
  </NativeButton>
}

export const SwitchRoot = createSwitch({ Root: nativeRoot(Switch) })
const Field = Input(nativeRoot(TextInput))
const Group = InputGroup(nativeRoot(View))
export function FieldInput({style, editable, accessibilityLabel, ...props}: TextInputProps) {
  return <Group isReadOnly={editable === false} style={{flex: 1}}>
    <Field {...props} aria-label={accessibilityLabel ?? props.placeholder ?? '输入内容'}
      editable={editable} style={style} />
  </Group>
}

const ModalRoot = modal(View)
type Props = React.PropsWithChildren<{ visible?: boolean, onRequestClose: () => void, animationType: 'fade' | 'slide' | 'none' }>
export function Surface({ visible = true, onRequestClose, animationType, children }: Props) {
  if (!visible) return null
  return <ModalRoot isOpen onClose={onRequestClose} animationPreset={animationType} useRNModal style={{flex: 1}}>
    {children}
  </ModalRoot>
}
