import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface ShutterButtonProps {
  onPress: () => void;
  disabled?: boolean;
  size?: number;
}

export const ShutterButton: React.FC<ShutterButtonProps> = ({
  onPress,
  disabled = false,
  size = 80,
}) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.container,
        { width: size, height: size, borderRadius: size / 2 },
        disabled && styles.disabled,
      ]}
      activeOpacity={0.8}
    >
      <View style={[styles.outerRing, { width: size, height: size, borderRadius: size / 2 }]}>
        <View style={[styles.innerButton, { width: size - 16, height: size - 16, borderRadius: (size - 16) / 2 }]}>
          <View style={[styles.centerDot, { width: size - 32, height: size - 32, borderRadius: (size - 32) / 2 }]} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.5,
  },
  outerRing: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
  innerButton: {
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerDot: {
    backgroundColor: '#2F2F2F',
  },
});

export default ShutterButton;
