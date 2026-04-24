// Haptic Signature System - Anti-Spoofing Vibration Challenge
import * as Haptics from 'expo-haptics';
import { Accelerometer } from 'expo-sensors';
import { HapticPattern } from './types';

// Vibration patterns (durations in ms)
export const HAPTIC_PATTERNS: Record<HapticPattern, number[]> = {
  PATTERN_A: [50, 100, 50],      // Short, medium gap, short (Heartbeat)
  PATTERN_B: [100, 50, 100],     // Medium, short gap, medium (Double Tap)
  PATTERN_C: [30, 30, 30, 100],  // Triple short, then medium (Morse Code)
  PATTERN_D: [80, 80, 80],       // Three equal (Triple Beat)
  PATTERN_E: [150, 50, 50, 50],  // Long followed by triple short (Long-Short)
};

const PATTERN_NAMES: Record<HapticPattern, string> = {
  PATTERN_A: 'Heartbeat',
  PATTERN_B: 'Double Tap',
  PATTERN_C: 'Morse Code',
  PATTERN_D: 'Triple Beat',
  PATTERN_E: 'Long-Short',
};

// Generate random pattern
export const generateRandomPattern = (): HapticPattern => {
  const patterns = Object.keys(HAPTIC_PATTERNS) as HapticPattern[];
  const randomIndex = Math.floor(Math.random() * patterns.length);
  return patterns[randomIndex];
};

// Get pattern name
export const getPatternName = (pattern: HapticPattern): string => {
  return PATTERN_NAMES[pattern];
};

// Execute haptic pattern
export const executeHapticPattern = async (pattern: HapticPattern): Promise<void> => {
  const timings = HAPTIC_PATTERNS[pattern];

  for (let i = 0; i < timings.length; i++) {
    const duration = timings[i];

    // Different intensity based on duration
    if (duration >= 100) {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } else if (duration >= 50) {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    // Wait between vibrations
    if (i < timings.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 30));
    }
  }
};

// Record sensor data during haptic challenge
export const recordHapticChallenge = async (
  pattern: HapticPattern
): Promise<{ success: boolean; confidence: number; details: string }> => {
  const readings: { x: number; y: number; z: number; timestamp: number }[] = [];

  // Set up accelerometer
  Accelerometer.setUpdateInterval(10);

  const subscription = Accelerometer.addListener((data) => {
    readings.push({
      x: data.x,
      y: data.y,
      z: data.z,
      timestamp: Date.now(),
    });
  });

  // Wait a moment for sensors to stabilize
  await new Promise(resolve => setTimeout(resolve, 100));

  // Execute pattern
  await executeHapticPattern(pattern);

  // Continue recording briefly after
  await new Promise(resolve => setTimeout(resolve, 300));

  // Stop recording
  subscription.remove();

  // Verify signature
  return verifyHapticSignature(pattern, readings);
};

// Verify haptic signature was detected
const verifyHapticSignature = (
  pattern: HapticPattern,
  readings: { x: number; y: number; z: number; timestamp: number }[]
): { success: boolean; confidence: number; details: string } => {
  if (readings.length < 10) {
    return {
      success: false,
      confidence: 0,
      details: 'Insufficient sensor data',
    };
  }

  // Calculate acceleration magnitudes
  const magnitudes = readings.map((r) =>
    Math.sqrt(r.x * r.x + r.y * r.y + r.z * r.z)
  );

  // Find peaks (vibration events)
  const threshold = 0.3;
  const peaks: { index: number; magnitude: number }[] = [];

  for (let i = 1; i < magnitudes.length - 1; i++) {
    if (
      magnitudes[i] > threshold &&
      magnitudes[i] > magnitudes[i - 1] &&
      magnitudes[i] > magnitudes[i + 1]
    ) {
      peaks.push({ index: i, magnitude: magnitudes[i] });
    }
  }

  // Expected number of vibrations
  const expectedVibrations = HAPTIC_PATTERNS[pattern].length;
  const vibrationCount = peaks.length;
  const countMatch = Math.abs(vibrationCount - expectedVibrations) <= 1;

  // Calculate average magnitude
  const avgMagnitude = magnitudes.reduce((a, b) => a + b, 0) / magnitudes.length;
  const hasSignificantMovement = avgMagnitude > 0.15;

  // Confidence score
  let confidence = 0;
  if (countMatch) confidence += 40;
  if (hasSignificantMovement) confidence += 30;
  if (vibrationCount >= expectedVibrations - 1) confidence += 30;

  const success = confidence >= 60;

  return {
    success,
    confidence,
    details: `Detected ${vibrationCount}/${expectedVibrations} vibrations, avg: ${avgMagnitude.toFixed(3)}`,
  };
};

// Full haptic challenge flow
export const performHapticChallenge = async (): Promise<{
  pattern: HapticPattern;
  verification: { success: boolean; confidence: number; details: string };
}> => {
  const pattern = generateRandomPattern();

  // Record and verify
  const verification = await recordHapticChallenge(pattern);

  return {
    pattern,
    verification,
  };
};
