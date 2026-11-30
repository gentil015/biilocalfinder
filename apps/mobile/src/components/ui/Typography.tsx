import { forwardRef, type ComponentRef } from 'react';
import {
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { fontFamilies } from '@/src/theme/metrics';

const defaultFont = { fontFamily: fontFamilies.interRegular, flexShrink: 1 } as const;

export const Text = forwardRef<ComponentRef<typeof NativeText>, TextProps>(function Text(
  { style, ...props },
  ref,
) {
  return <NativeText ref={ref} {...props} style={[defaultFont, style]} />;
});

export const TextInput = forwardRef<ComponentRef<typeof NativeTextInput>, TextInputProps>(function TextInput(
  { style, ...props },
  ref,
) {
  return <NativeTextInput ref={ref} {...props} style={[defaultFont, style]} />;
});
