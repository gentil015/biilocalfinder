import { forwardRef, type ComponentRef } from 'react';
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { face, withFace } from '@/src/theme/metrics';

const defaultFont = { ...face('body', 400), flexShrink: 1 } as const;

export const Text = forwardRef<ComponentRef<typeof NativeText>, TextProps>(function Text(
  { style, ...props },
  ref,
) {
  return <NativeText ref={ref} {...props} style={withFace([defaultFont, style])} />;
});

export const TextInput = forwardRef<ComponentRef<typeof NativeTextInput>, TextInputProps>(function TextInput(
  { style, ...props },
  ref,
) {
  return <NativeTextInput ref={ref} {...props} style={withFace([defaultFont, style])} />;
});
