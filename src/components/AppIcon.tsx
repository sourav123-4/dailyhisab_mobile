import React from 'react';
import { View } from 'react-native';
import { drawMoreIcons } from './AppIconMore';

export type IconName =
  | 'dashboard'
  | 'home'
  | 'hisab'
  | 'voice'
  | 'loans'
  | 'invest'
  | 'salary'
  | 'debts'
  | 'planner'
  | 'budgets'
  | 'settings'
  | 'menu'
  | 'close'
  | 'check'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-up'
  | 'chevron-down'
  | 'back'
  | 'arrow-left'
  | 'search'
  | 'filter'
  | 'cloud'
  | 'lock'
  | 'fingerprint'
  | 'faceid'
  | 'edit'
  | 'trash'
  | 'plus'
  | 'share'
  | 'arrow-up'
  | 'arrow-down'
  | 'arrow-down-circle'
  | 'circle-arrow-down'
  | 'arrow-right'
  | 'food'
  | 'bills'
  | 'transport'
  | 'shopping'
  | 'entertainment'
  | 'health'
  | 'trading'
  | 'stocks'
  | 'income'
  | 'emi'
  | 'refresh'
  | 'reload'
  | 'bell'
  | 'bell-dot'
  | 'eye'
  | 'eye-off'
  | 'clock'
  | 'dots-vertical'
  | 'exchange'
  | 'sliders'
  | 'grid'
  | 'shield-check'
  | 'user'
  | 'scan'
  | 'reports'
  | 'logout'
  | 'power'
  | 'building'
  | 'users'
  | 'contact'
  | 'deal'
  | 'document'
  | 'calendar'
  | 'calendar-clock'
  | 'download'
  | 'upload'
  | 'dumbbell'
  | 'spark'
  | 'play'
  | 'flame'
  | 'scale'
  | 'general';

interface AppIconProps {
  name: IconName | string;
  size?: number;
  color?: string;
}

export const AppIcon = React.memo(function AppIcon({
  name,
  size = 20,
  color = '#ffffff',
}: AppIconProps) {
  const iconSize = size;
  const strokeWidth = Math.max(1.8, Math.round(size / 10));

  switch (name) {
    case 'dashboard':
      // 4-box modern grid icon
      return (
        <View style={{ width: iconSize, height: iconSize, justifyContent: 'space-between', padding: 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', height: (iconSize - 4) / 2 }}>
            <View style={{ width: (iconSize - 4) / 2, backgroundColor: color, borderRadius: 2.5 }} />
            <View style={{ width: (iconSize - 4) / 2, backgroundColor: color, borderRadius: 2.5, opacity: 0.65 }} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', height: (iconSize - 4) / 2 }}>
            <View style={{ width: (iconSize - 4) / 2, backgroundColor: color, borderRadius: 2.5, opacity: 0.65 }} />
            <View style={{ width: (iconSize - 4) / 2, backgroundColor: color, borderRadius: 2.5 }} />
          </View>
        </View>
      );

    case 'hisab':
      // Clean ledger sheet with horizontal lines
      return (
        <View
          style={{
            width: iconSize * 0.85,
            height: iconSize,
            borderRadius: 3,
            borderWidth: strokeWidth,
            borderColor: color,
            padding: 2,
            justifyContent: 'space-around',
          }}
        >
          <View style={{ height: strokeWidth, backgroundColor: color, width: '70%', borderRadius: 1 }} />
          <View style={{ height: strokeWidth, backgroundColor: color, width: '85%', borderRadius: 1 }} />
          <View style={{ height: strokeWidth, backgroundColor: color, width: '50%', borderRadius: 1 }} />
        </View>
      );

    case 'voice':
      // Microphone capsule icon
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.44,
              height: iconSize * 0.65,
              borderRadius: iconSize * 0.22,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              position: 'absolute',
              bottom: 2,
              width: iconSize * 0.72,
              height: iconSize * 0.45,
              borderBottomLeftRadius: iconSize * 0.36,
              borderBottomRightRadius: iconSize * 0.36,
              borderWidth: strokeWidth,
              borderTopWidth: 0,
              borderColor: color,
            }}
          />
        </View>
      );

    case 'edit':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.72,
              height: strokeWidth * 1.3,
              borderRadius: strokeWidth,
              backgroundColor: color,
              transform: [{ rotate: '-38deg' }],
            }}
          />
          <View
            style={{
              position: 'absolute',
              right: iconSize * 0.12,
              top: iconSize * 0.18,
              width: strokeWidth * 2.2,
              height: strokeWidth * 2.2,
              borderRadius: 1,
              backgroundColor: color,
              transform: [{ rotate: '-38deg' }],
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: iconSize * 0.13,
              bottom: iconSize * 0.12,
              width: iconSize * 0.62,
              height: strokeWidth,
              borderRadius: strokeWidth,
              backgroundColor: color,
              opacity: 0.45,
            }}
          />
        </View>
      );

    case 'loans':
      // Card with magnetic strip
      return (
        <View
          style={{
            width: iconSize * 1.05,
            height: iconSize * 0.75,
            borderRadius: 3.5,
            borderWidth: strokeWidth,
            borderColor: color,
            justifyContent: 'space-between',
            paddingVertical: 2,
          }}
        >
          <View style={{ height: strokeWidth * 1.3, backgroundColor: color, width: '100%' }} />
          <View style={{ height: strokeWidth, backgroundColor: color, width: '35%', marginLeft: 2, borderRadius: 1 }} />
        </View>
      );

    case 'invest':
    case 'trading':
    case 'stocks':
      // Trending upward chart icon
      return (
        <View style={{ width: iconSize, height: iconSize, justifyContent: 'flex-end', paddingBottom: 1, paddingLeft: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', width: '100%', height: '80%' }}>
            <View style={{ width: (iconSize - 6) / 3, height: '40%', backgroundColor: color, borderRadius: 1.5, opacity: 0.7 }} />
            <View style={{ width: (iconSize - 6) / 3, height: '70%', backgroundColor: color, borderRadius: 1.5, opacity: 0.85 }} />
            <View style={{ width: (iconSize - 6) / 3, height: '100%', backgroundColor: color, borderRadius: 1.5 }} />
          </View>
        </View>
      );

    case 'salary':
    case 'income':
      // Cash / Banknote icon
      return (
        <View
          style={{
            width: iconSize * 1.05,
            height: iconSize * 0.72,
            borderRadius: 3.5,
            borderWidth: strokeWidth,
            borderColor: color,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View style={{ width: iconSize * 0.32, height: iconSize * 0.32, borderRadius: (iconSize * 0.32) / 2, borderWidth: strokeWidth * 0.9, borderColor: color }} />
        </View>
      );

    case 'debts':
      // Two-way horizontal transaction arrows
      return (
        <View style={{ width: iconSize, height: iconSize, justifyContent: 'center', gap: iconSize * 0.16 }}>
          {/* Top arrow pointing right */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ height: strokeWidth, backgroundColor: color, width: '68%', borderRadius: strokeWidth / 2 }} />
            <View
              style={{
                width: 0,
                height: 0,
                borderTopWidth: iconSize * 0.16,
                borderBottomWidth: iconSize * 0.16,
                borderLeftWidth: iconSize * 0.22,
                borderTopColor: 'transparent',
                borderBottomColor: 'transparent',
                borderLeftColor: color,
              }}
            />
          </View>
          {/* Bottom arrow pointing left */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}>
            <View
              style={{
                width: 0,
                height: 0,
                borderTopWidth: iconSize * 0.16,
                borderBottomWidth: iconSize * 0.16,
                borderRightWidth: iconSize * 0.22,
                borderTopColor: 'transparent',
                borderBottomColor: 'transparent',
                borderRightColor: color,
              }}
            />
            <View style={{ height: strokeWidth, backgroundColor: color, width: '68%', borderRadius: strokeWidth / 2 }} />
          </View>
        </View>
      );

    case 'planner':
      // Calendar / Target icon
      return (
        <View
          style={{
            width: iconSize * 0.9,
            height: iconSize * 0.95,
            borderRadius: 3.5,
            borderWidth: strokeWidth,
            borderColor: color,
            overflow: 'hidden',
          }}
        >
          <View style={{ height: strokeWidth * 2.2, backgroundColor: color, width: '100%' }} />
          <View style={{ flex: 1, padding: 2, justifyContent: 'space-around' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              <View style={{ width: 2, height: 2, backgroundColor: color, borderRadius: 1 }} />
              <View style={{ width: 2, height: 2, backgroundColor: color, borderRadius: 1 }} />
              <View style={{ width: 2, height: 2, backgroundColor: color, borderRadius: 1 }} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              <View style={{ width: 2, height: 2, backgroundColor: color, borderRadius: 1 }} />
              <View style={{ width: 2, height: 2, backgroundColor: color, borderRadius: 1 }} />
              <View style={{ width: 2, height: 2, backgroundColor: color, borderRadius: 1 }} />
            </View>
          </View>
        </View>
      );

    case 'budgets':
    case 'settings':
      // Modern 3-slider equalizer settings icon
      return (
        <View style={{ width: iconSize, height: iconSize, justifyContent: 'space-around', paddingVertical: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ height: strokeWidth, backgroundColor: color, flex: 1, borderRadius: 1 }} />
            <View style={{ width: strokeWidth * 2.8, height: strokeWidth * 2.8, borderRadius: strokeWidth * 1.4, backgroundColor: color, marginHorizontal: 2 }} />
            <View style={{ height: strokeWidth, backgroundColor: color, flex: 2, borderRadius: 1 }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ height: strokeWidth, backgroundColor: color, flex: 2, borderRadius: 1 }} />
            <View style={{ width: strokeWidth * 2.8, height: strokeWidth * 2.8, borderRadius: strokeWidth * 1.4, backgroundColor: color, marginHorizontal: 2 }} />
            <View style={{ height: strokeWidth, backgroundColor: color, flex: 1, borderRadius: 1 }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ height: strokeWidth, backgroundColor: color, flex: 1.2, borderRadius: 1 }} />
            <View style={{ width: strokeWidth * 2.8, height: strokeWidth * 2.8, borderRadius: strokeWidth * 1.4, backgroundColor: color, marginHorizontal: 2 }} />
            <View style={{ height: strokeWidth, backgroundColor: color, flex: 1.8, borderRadius: 1 }} />
          </View>
        </View>
      );

    case 'menu':
      // Bold 3-bar Hamburger Icon
      return (
        <View style={{ width: iconSize, height: iconSize * 0.72, justifyContent: 'space-between' }}>
          <View style={{ height: Math.max(2.8, strokeWidth * 1.5), backgroundColor: color, borderRadius: 99, width: '100%' }} />
          <View style={{ height: Math.max(2.8, strokeWidth * 1.5), backgroundColor: color, borderRadius: 99, width: '100%' }} />
          <View style={{ height: Math.max(2.8, strokeWidth * 1.5), backgroundColor: color, borderRadius: 99, width: '100%' }} />
        </View>
      );

    case 'close':
    case 'x':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              position: 'absolute',
              width: iconSize * 0.72,
              height: strokeWidth,
              backgroundColor: color,
              borderRadius: strokeWidth / 2,
              transform: [{ rotate: '45deg' }],
            }}
          />
          <View
            style={{
              position: 'absolute',
              width: iconSize * 0.72,
              height: strokeWidth,
              backgroundColor: color,
              borderRadius: strokeWidth / 2,
              transform: [{ rotate: '-45deg' }],
            }}
          />
        </View>
      );

    case 'check':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.32,
              height: iconSize * 0.55,
              borderBottomWidth: Math.max(2.2, strokeWidth * 1.15),
              borderRightWidth: Math.max(2.2, strokeWidth * 1.15),
              borderColor: color,
              borderRadius: 1,
              transform: [{ rotate: '45deg' }],
              marginTop: -iconSize * 0.12,
              marginLeft: iconSize * 0.06,
            }}
          />
        </View>
      );

    case 'chevron-left':
    case 'arrow-left':
    case 'back':
      // Sleek, balanced back navigation chevron
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.44,
              height: iconSize * 0.44,
              borderLeftWidth: Math.max(2.4, strokeWidth * 1.2),
              borderBottomWidth: Math.max(2.4, strokeWidth * 1.2),
              borderColor: color,
              borderRadius: 1.5,
              transform: [{ rotate: '45deg' }],
              marginLeft: iconSize * 0.12,
            }}
          />
        </View>
      );

    case 'chevron-right':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.44,
              height: iconSize * 0.44,
              borderRightWidth: Math.max(2.4, strokeWidth * 1.2),
              borderTopWidth: Math.max(2.4, strokeWidth * 1.2),
              borderColor: color,
              borderRadius: 1.5,
              transform: [{ rotate: '45deg' }],
              marginRight: iconSize * 0.12,
            }}
          />
        </View>
      );

    case 'chevron-up':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.44,
              height: iconSize * 0.44,
              borderLeftWidth: Math.max(2.2, strokeWidth),
              borderTopWidth: Math.max(2.2, strokeWidth),
              borderColor: color,
              borderRadius: 1.5,
              transform: [{ rotate: '45deg' }],
              marginTop: iconSize * 0.16,
            }}
          />
        </View>
      );

    case 'chevron-down':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.44,
              height: iconSize * 0.44,
              borderRightWidth: Math.max(2.2, strokeWidth),
              borderBottomWidth: Math.max(2.2, strokeWidth),
              borderColor: color,
              borderRadius: 1.5,
              transform: [{ rotate: '45deg' }],
              marginBottom: iconSize * 0.16,
            }}
          />
        </View>
      );

    case 'search':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.56,
              height: iconSize * 0.56,
              borderRadius: (iconSize * 0.56) / 2,
              borderWidth: strokeWidth,
              borderColor: color,
              marginTop: -iconSize * 0.12,
              marginLeft: -iconSize * 0.12,
            }}
          />
          <View
            style={{
              position: 'absolute',
              right: iconSize * 0.12,
              bottom: iconSize * 0.12,
              width: iconSize * 0.32,
              height: strokeWidth,
              backgroundColor: color,
              borderRadius: strokeWidth / 2,
              transform: [{ rotate: '45deg' }],
            }}
          />
        </View>
      );

    case 'share':
      return (
        <View style={{ width: iconSize, height: iconSize, justifyContent: 'space-between', padding: 2 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ width: strokeWidth * 2.2, height: strokeWidth * 2.2, borderRadius: strokeWidth * 1.1, backgroundColor: color }} />
            <View style={{ width: strokeWidth * 2.2, height: strokeWidth * 2.2, borderRadius: strokeWidth * 1.1, backgroundColor: color }} />
          </View>
          <View style={{ width: strokeWidth * 2.2, height: strokeWidth * 2.2, borderRadius: strokeWidth * 1.1, backgroundColor: color, alignSelf: 'center' }} />
        </View>
      );

    case 'plus':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: iconSize * 0.72, height: strokeWidth, backgroundColor: color, borderRadius: strokeWidth / 2 }} />
          <View style={{ position: 'absolute', width: strokeWidth, height: iconSize * 0.72, backgroundColor: color, borderRadius: strokeWidth / 2 }} />
        </View>
      );

    case 'trash':
      return (
        <View style={{ width: iconSize * 0.85, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ height: strokeWidth, backgroundColor: color, width: '90%', borderRadius: 1, marginBottom: 2 }} />
          <View
            style={{
              width: '75%',
              height: iconSize * 0.65,
              borderWidth: strokeWidth,
              borderColor: color,
              borderTopWidth: 0,
              borderBottomLeftRadius: 3,
              borderBottomRightRadius: 3,
            }}
          />
        </View>
      );

    case 'lock':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'flex-end' }}>
          <View
            style={{
              width: iconSize * 0.55,
              height: iconSize * 0.5,
              borderWidth: strokeWidth,
              borderBottomWidth: 0,
              borderColor: color,
              borderTopLeftRadius: iconSize * 0.28,
              borderTopRightRadius: iconSize * 0.28,
              marginBottom: -1,
            }}
          />
          <View
            style={{
              width: iconSize * 0.85,
              height: iconSize * 0.55,
              borderRadius: 3.5,
              backgroundColor: color,
            }}
          />
        </View>
      );

    case 'cloud':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.82,
              height: iconSize * 0.48,
              borderRadius: iconSize * 0.24,
              borderWidth: strokeWidth,
              borderColor: color,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          />
          <View
            style={{
              position: 'absolute',
              top: iconSize * 0.16,
              left: iconSize * 0.26,
              width: iconSize * 0.38,
              height: iconSize * 0.38,
              borderRadius: (iconSize * 0.38) / 2,
              borderWidth: strokeWidth,
              borderColor: color,
              borderBottomColor: 'transparent',
            }}
          />
        </View>
      );

    case 'arrow-up':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: strokeWidth, height: iconSize * 0.65, backgroundColor: color, borderRadius: strokeWidth / 2 }} />
          <View
            style={{
              position: 'absolute',
              top: iconSize * 0.16,
              width: iconSize * 0.35,
              height: iconSize * 0.35,
              borderTopWidth: strokeWidth,
              borderLeftWidth: strokeWidth,
              borderColor: color,
              borderRadius: 1,
              transform: [{ rotate: '45deg' }],
            }}
          />
        </View>
      );

    case 'arrow-down':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: strokeWidth, height: iconSize * 0.65, backgroundColor: color, borderRadius: strokeWidth / 2 }} />
          <View
            style={{
              position: 'absolute',
              bottom: iconSize * 0.16,
              width: iconSize * 0.35,
              height: iconSize * 0.35,
              borderBottomWidth: strokeWidth,
              borderRightWidth: strokeWidth,
              borderColor: color,
              borderRadius: 1,
              transform: [{ rotate: '45deg' }],
            }}
          />
        </View>
      );

    case 'arrow-down-circle':
    case 'circle-arrow-down':
      return (
        <View
          style={{
            width: iconSize,
            height: iconSize,
            borderRadius: iconSize / 2,
            borderWidth: Math.max(1.4, strokeWidth * 0.85),
            borderColor: color,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Arrow stem */}
          <View
            style={{
              width: Math.max(2, strokeWidth),
              height: iconSize * 0.38,
              backgroundColor: color,
              borderRadius: 1,
              marginBottom: -1,
            }}
          />
          {/* Downward triangle arrow head */}
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: iconSize * 0.22,
              borderRightWidth: iconSize * 0.22,
              borderTopWidth: iconSize * 0.22,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderTopColor: color,
            }}
          />
        </View>
      );

    case 'food':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.72,
              height: iconSize * 0.72,
              borderRadius: (iconSize * 0.72) / 2,
              borderWidth: strokeWidth,
              borderColor: color,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View style={{ width: iconSize * 0.36, height: iconSize * 0.36, borderRadius: (iconSize * 0.36) / 2, borderWidth: strokeWidth * 0.8, borderColor: color }} />
          </View>
        </View>
      );

    case 'bills':
    case 'emi':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: iconSize * 0.2,
              borderRightWidth: iconSize * 0.2,
              borderBottomWidth: iconSize * 0.35,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderBottomColor: color,
              transform: [{ rotate: '15deg' }],
              marginTop: -2,
            }}
          />
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: iconSize * 0.2,
              borderRightWidth: iconSize * 0.2,
              borderTopWidth: iconSize * 0.35,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderTopColor: color,
              transform: [{ rotate: '15deg' }],
              marginTop: -2,
            }}
          />
        </View>
      );

    case 'transport':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.85,
              height: iconSize * 0.55,
              borderRadius: 3,
              borderWidth: strokeWidth,
              borderColor: color,
              justifyContent: 'space-between',
              paddingHorizontal: 2,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 1 }}>
              <View style={{ width: 3, height: 2, backgroundColor: color }} />
              <View style={{ width: 3, height: 2, backgroundColor: color }} />
            </View>
          </View>
        </View>
      );

    case 'shopping':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2 }}>
          <View
            style={{
              width: iconSize * 0.45,
              height: iconSize * 0.35,
              borderWidth: strokeWidth,
              borderBottomWidth: 0,
              borderColor: color,
              borderTopLeftRadius: iconSize * 0.22,
              borderTopRightRadius: iconSize * 0.22,
              marginBottom: -1,
            }}
          />
          <View
            style={{
              width: iconSize * 0.8,
              height: iconSize * 0.55,
              borderRadius: 2.5,
              borderWidth: strokeWidth,
              borderColor: color,
            }}
          />
        </View>
      );

    case 'entertainment':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: iconSize * 0.85,
              height: iconSize * 0.65,
              borderRadius: 3,
              borderWidth: strokeWidth,
              borderColor: color,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                width: 0,
                height: 0,
                borderTopWidth: iconSize * 0.15,
                borderBottomWidth: iconSize * 0.15,
                borderLeftWidth: iconSize * 0.22,
                borderTopColor: 'transparent',
                borderBottomColor: 'transparent',
                borderLeftColor: color,
                marginLeft: 2,
              }}
            />
          </View>
        </View>
      );

    case 'health':
      return (
        <View style={{ width: iconSize, height: iconSize, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: iconSize * 0.68, height: strokeWidth * 1.5, backgroundColor: color, borderRadius: 1 }} />
          <View style={{ position: 'absolute', width: strokeWidth * 1.5, height: iconSize * 0.68, backgroundColor: color, borderRadius: 1 }} />
        </View>
      );

    default:
      return drawMoreIcons(name, iconSize, strokeWidth, color) ?? (
        <View style={{ width: iconSize * 0.6, height: iconSize * 0.6, borderRadius: (iconSize * 0.6) / 2, backgroundColor: color }} />
      );
  }
});
