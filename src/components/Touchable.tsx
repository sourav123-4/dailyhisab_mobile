import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Same props and look as React Native's TouchableOpacity (dims while pressed), built on Pressable.
 * TouchableOpacity sets up an animation for every button; with hundreds of buttons that made each
 * page take noticeably longer to draw and to redraw. This one only changes opacity while held.
 */
export type TouchableOpacityProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Opacity while pressed (default 0.2, as TouchableOpacity). */
  activeOpacity?: number;
  /** Milliseconds before the press starts (TouchableOpacity's delayPressIn). */
  delayPressIn?: number;
};

export const TouchableOpacity = React.forwardRef<React.ElementRef<typeof Pressable>, TouchableOpacityProps>(
  function TouchableOpacity({ style, activeOpacity = 0.2, disabled, accessibilityState, delayPressIn, ...rest }, ref) {
    return (
      <Pressable
        ref={ref}
        disabled={disabled}
        {...(delayPressIn ? { unstable_pressDelay: delayPressIn } : {})}
        accessibilityState={disabled ? { ...accessibilityState, disabled: true } : accessibilityState}
        style={({ pressed }) => (pressed && !disabled ? [style, { opacity: activeOpacity }] : style)}
        {...rest}
      />
    );
  },
);
