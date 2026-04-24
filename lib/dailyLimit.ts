// Daily One Photo Limit System
import AsyncStorage from '@react-native-async-storage/async-storage';

const DAILY_PHOTO_KEY = '@veritas_daily_photo_timestamp';
const DAILY_RESET_HOUR = 0; // Reset at midnight

export interface DailyStatus {
  canCapture: boolean;
  timeRemaining: number; // milliseconds
  nextAvailableTime: number;
  hasCapturedToday: boolean;
}

// Get current date string (YYYY-MM-DD)
const getDateString = (timestamp: number): string => {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

// Get next midnight timestamp
const getNextMidnight = (): number => {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  return tomorrow.getTime();
};

// Check if can capture today
export const checkDailyStatus = async (): Promise<DailyStatus> => {
  try {
    const lastCaptureJson = await AsyncStorage.getItem(DAILY_PHOTO_KEY);
    const now = Date.now();

    if (!lastCaptureJson) {
      return {
        canCapture: true,
        timeRemaining: 0,
        nextAvailableTime: now,
        hasCapturedToday: false,
      };
    }

    const lastCapture = JSON.parse(lastCaptureJson);
    const lastDate = getDateString(lastCapture.timestamp);
    const todayDate = getDateString(now);

    if (lastDate !== todayDate) {
      // New day, can capture
      return {
        canCapture: true,
        timeRemaining: 0,
        nextAvailableTime: now,
        hasCapturedToday: false,
      };
    }

    // Already captured today
    const nextMidnight = getNextMidnight();
    const timeRemaining = nextMidnight - now;

    return {
      canCapture: false,
      timeRemaining,
      nextAvailableTime: nextMidnight,
      hasCapturedToday: true,
    };
  } catch (error) {
    console.error('Daily limit check error:', error);
    return {
      canCapture: true,
      timeRemaining: 0,
      nextAvailableTime: Date.now(),
      hasCapturedToday: false,
    };
  }
};

// Record photo capture
export const recordPhotoCapture = async (): Promise<boolean> => {
  try {
    const now = Date.now();
    await AsyncStorage.setItem(DAILY_PHOTO_KEY, JSON.stringify({
      timestamp: now,
      date: getDateString(now),
    }));
    return true;
  } catch (error) {
    console.error('Record capture error:', error);
    return false;
  }
};

// Format time remaining for display
export const formatTimeRemaining = (milliseconds: number): string => {
  const hours = Math.floor(milliseconds / (1000 * 60 * 60));
  const minutes = Math.floor((milliseconds % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
};

// Force reset (for testing)
export const resetDailyLimit = async (): Promise<void> => {
  await AsyncStorage.removeItem(DAILY_PHOTO_KEY);
};
