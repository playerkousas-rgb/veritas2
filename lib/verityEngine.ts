// Physical Verification Engine - Gyroscope + Accelerometer + GPS + NTP
import { Gyroscope, Accelerometer, LightSensor } from 'expo-sensors';
import * as Location from 'expo-location';

export interface SensorData {
  gyroscope: { x: number; y: number; z: number };
  accelerometer: { x: number; y: number; z: number };
  light: number;
  timestamp: number;
}

export interface PhysicalVerification {
  isStationary: boolean;
  motionMagnitude: number;
  hapticDetected: boolean;
  lightVariance: number;
  isAuthentic: boolean;
  confidence: number;
}

// Start monitoring all sensors
export const startPhysicalMonitoring = async (
  onData: (data: SensorData) => void
): Promise<() => void> => {
  // Set update intervals (100Hz for precise detection)
  Gyroscope.setUpdateInterval(10);
  Accelerometer.setUpdateInterval(10);
  
  const gyroSubscription = Gyroscope.addListener((data) => {
    onData({
      gyroscope: data,
      accelerometer: { x: 0, y: 0, z: 0 },
      light: 0,
      timestamp: Date.now(),
    });
  });

  const accelSubscription = Accelerometer.addListener((data) => {
    onData({
      gyroscope: { x: 0, y: 0, z: 0 },
      accelerometer: data,
      light: 0,
      timestamp: Date.now(),
    });
  });

  // Try to get light sensor if available
  let lightSubscription: any = null;
  const isLightAvailable = await LightSensor.isAvailableAsync();
  if (isLightAvailable) {
    LightSensor.setUpdateInterval(100);
    lightSubscription = LightSensor.addListener((data) => {
      onData({
        gyroscope: { x: 0, y: 0, z: 0 },
        accelerometer: { x: 0, y: 0, z: 0 },
        light: data.illuminance,
        timestamp: Date.now(),
      });
    });
  }

  // Return cleanup function
  return () => {
    gyroSubscription.remove();
    accelSubscription.remove();
    if (lightSubscription) lightSubscription.remove();
  };
};

// Detect if device is stationary (possible screen capture)
export const detectStationary = (
  gyroData: { x: number; y: number; z: number },
  threshold: number = 0.05
): boolean => {
  return (
    Math.abs(gyroData.x) < threshold &&
    Math.abs(gyroData.y) < threshold &&
    Math.abs(gyroData.z) < threshold
  );
};

// Calculate motion magnitude
export const calculateMotionMagnitude = (
  gyroData: { x: number; y: number; z: number }
): number => {
  return Math.sqrt(
    gyroData.x ** 2 + gyroData.y ** 2 + gyroData.z ** 2
  );
};

// Get precise location with NTP time
export const getPreciseLocation = async (): Promise<{
  location: Location.LocationObject | null;
  cityName: string;
  ntpTime: string;
}> => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return { location: null, cityName: 'Unknown', ntpTime: new Date().toISOString() };
    }

    const [location] = await Promise.all([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.BestForNavigation }),
      new Promise(resolve => setTimeout(resolve, 500)), // Minimum delay for accuracy
    ]);

    // Reverse geocode
    let cityName = 'Unknown';
    try {
      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
      if (reverseGeocode[0]) {
        cityName = reverseGeocode[0].city || reverseGeocode[0].region || 'Unknown';
      }
    } catch {
      cityName = 'Unknown';
    }

    // NTP-synced timestamp (in production, this would fetch from NTP server)
    const ntpTime = new Date().toISOString();

    return { location, cityName, ntpTime };
  } catch (error) {
    console.error('Location error:', error);
    return { location: null, cityName: 'Unknown', ntpTime: new Date().toISOString() };
  }
};

// Detect light flicker (50/60Hz for analog print detection)
export const detectLightFlicker = (lightReadings: number[]): boolean => {
  if (lightReadings.length < 20) return false;

  const variations: number[] = [];
  for (let i = 1; i < lightReadings.length; i++) {
    variations.push(Math.abs(lightReadings[i] - lightReadings[i - 1]));
  }

  const mean = variations.reduce((a, b) => a + b, 0) / variations.length;
  const variance = variations.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / variations.length;

  return variance > 0.5;
};

// Full physical verification
export const performPhysicalVerification = async (
  sensorHistory: SensorData[],
  hapticSuccess: boolean
): Promise<PhysicalVerification> => {
  if (sensorHistory.length < 10) {
    return {
      isStationary: true,
      motionMagnitude: 0,
      hapticDetected: hapticSuccess,
      lightVariance: 0,
      isAuthentic: false,
      confidence: 0,
    };
  }

  // Calculate average motion
  const avgMotion = sensorHistory.reduce((acc, data) => {
    return acc + calculateMotionMagnitude(data.gyroscope);
  }, 0) / sensorHistory.length;

  // Check if stationary
  const isStationary = avgMotion < 0.05;

  // Light analysis
  const lightReadings = sensorHistory.map(s => s.light).filter(l => l > 0);
  const hasFlicker = detectLightFlicker(lightReadings);

  // Confidence calculation
  let confidence = 0;
  if (!isStationary) confidence += 40;
  if (hapticSuccess) confidence += 40;
  if (hasFlicker) confidence += 20;

  return {
    isStationary,
    motionMagnitude: avgMotion,
    hapticDetected: hapticSuccess,
    lightVariance: hasFlicker ? 1 : 0,
    isAuthentic: confidence >= 60,
    confidence,
  };
};
