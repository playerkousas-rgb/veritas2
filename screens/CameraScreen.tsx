import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Animated,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { CameraView, useCameraPermissions, CameraCapturedPicture } from 'expo-camera';
import { Gyroscope, Accelerometer, LightSensor } from 'expo-sensors';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList, VeritasPhoto, PhotoMetadata } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { generateRandomPattern, getPatternName, HapticPattern, performHapticChallenge } from '../lib/hapticSignature';
import { calculateVerityScore } from '../lib/verityScore';
import { addPhotoToDaily } from '../lib/dailyJournal';
import { canAddPhotoToday } from '../lib/dailyLimit';
import { audioManager } from '../lib/audio';
import ShutterButton from '../components/ShutterButton';
import HumanityCheck, { HumanityCheckResult } from '../components/HumanityCheck';
import Darkroom from '../components/Darkroom';

const { width, height } = Dimensions.get('window');

type CameraScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Camera'>;

interface CameraScreenProps {
  navigation: CameraScreenNavigationProp;
}

const COLORS = {
  background: '#F9F7F2',
  ink: '#2F2F2F',
  pencil: '#8B8680',
  accent: '#8B7355',
  paper: '#FAFAFA',
};

export const CameraScreen: React.FC<CameraScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [gyroData, setGyroData] = useState({ x: 0, y: 0, z: 0 });
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [cityName, setCityName] = useState('Unknown');
  const [brightnessReadings, setBrightnessReadings] = useState<number[]>([]);
  const [canCapture, setCanCapture] = useState(true);

  const [hapticChallenge, setHapticChallenge] = useState<{
    pattern: HapticPattern;
    verification: { success: boolean; confidence: number; details: string };
  } | null>(null);
  const [showHapticIndicator, setShowHapticIndicator] = useState(false);

  const [capturedPhoto, setCapturedPhoto] = useState<CameraCapturedPicture | null>(null);
  const [photoMetadata, setPhotoMetadata] = useState<PhotoMetadata | null>(null);
  const [showHumanityCheck, setShowHumanityCheck] = useState(false);
  const [humanityResult, setHumanityResult] = useState<HumanityCheckResult | null>(null);
  const [showDarkroom, setShowDarkroom] = useState(false);
  const [verityScore, setVerityScore] = useState<any>(null);

  const flashAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    checkDailyLimit();
    initSensors();
    return () => {
      // Cleanup sensors
    };
  }, []);

  const checkDailyLimit = async () => {
    const canAdd = await canAddPhotoToday();
    if (!canAdd) {
      setCanCapture(false);
      Alert.alert(
        'Daily Limit Reached',
        'You can only capture one photo per day in Veritas. Come back tomorrow for your next authentic moment.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    }
  };

  const initSensors = async () => {
    // Gyroscope
    Gyroscope.setUpdateInterval(100);
    Gyroscope.addListener((data) => setGyroData(data));

    // Light sensor
    const isLightAvailable = await LightSensor.isAvailableAsync();
    if (isLightAvailable) {
      LightSensor.setUpdateInterval(100);
      LightSensor.addListener((data) => {
        setBrightnessReadings((prev) => [...prev.slice(-50), data.illuminance]);
      });
    }

    // Location
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === 'granted') {
      const loc = await Location.getCurrentPositionAsync({});
      setLocation(loc);
      try {
        const reverseGeocode = await Location.reverseGeocodeAsync({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
        if (reverseGeocode[0]) {
          setCityName(reverseGeocode[0].city || reverseGeocode[0].region || 'Unknown');
        }
      } catch {
        setCityName('Unknown');
      }
    }
  };

  const triggerFlash = () => {
    Animated.sequence([
      Animated.timing(flashAnim, { toValue: 1, duration: 50, useNativeDriver: true }),
      Animated.timing(flashAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
    ]).start();
  };

  const detectStationary = () => {
    const threshold = 0.05;
    return (
      Math.abs(gyroData.x) < threshold &&
      Math.abs(gyroData.y) < threshold &&
      Math.abs(gyroData.z) < threshold
    );
  };

  const generateVeritasHash = (timestamp: number, lat: number, lng: number): string => {
    const data = `${timestamp}-${lat}-${lng}-VERITAS`;
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return `VER${Math.abs(hash).toString(16).toUpperCase().slice(0, 8)}`;
  };

  const takePicture = useCallback(async () => {
    if (!cameraRef.current || !canCapture || isCapturing) return;

    setIsCapturing(true);

    // Step 0: Play film wind sound
    await audioManager.playFilmWind();
    await new Promise((resolve) => setTimeout(resolve, 400));

    // Step 1: Haptic Challenge
    setShowHapticIndicator(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const hapticResult = await performHapticChallenge();
    setHapticChallenge(hapticResult);
    setShowHapticIndicator(false);

    if (!hapticResult.verification.success) {
      Alert.alert(
        'Haptic Verification Warning',
        'Could not verify physical touch signature. Please hold the device naturally when capturing.',
        [
          { text: 'Cancel', style: 'cancel', onPress: () => setIsCapturing(false) },
          { text: 'Continue', onPress: () => proceedWithCapture(hapticResult) },
        ]
      );
    } else {
      proceedWithCapture(hapticResult);
    }
  }, [canCapture, isCapturing, gyroData, location, cityName, brightnessReadings]);

  const proceedWithCapture = async (hapticResult: any) => {
    try {
      // Play shutter sound + flash
      await audioManager.playShutter();
      triggerFlash();

      const photo = await cameraRef.current!.takePictureAsync({
        quality: 0.9,
        skipProcessing: false,
      });

      if (!photo) throw new Error('Failed to capture');

      setCapturedPhoto(photo);

      // Generate metadata
      const timestamp = Date.now();
      const lat = location?.coords.latitude || 0;
      const lng = location?.coords.longitude || 0;
      const altitude = location?.coords.altitude || 0;

      const metadata: PhotoMetadata = {
        id: `meta-${timestamp}`,
        timestamp,
        ntpTime: new Date(timestamp).toISOString(),
        latitude: lat,
        longitude: lng,
        altitude,
        gyroscopeX: gyroData.x,
        gyroscopeY: gyroData.y,
        gyroscopeZ: gyroData.z,
        isStationary: detectStationary(),
        cityName,
        veritasHash: generateVeritasHash(timestamp, lat, lng),
      };

      setPhotoMetadata(metadata);

      // Calculate verity score
      const score = calculateVerityScore(metadata, hapticResult.verification, brightnessReadings);
      setVerityScore(score);

      // Show humanity check
      setShowHumanityCheck(true);
    } catch (error) {
      console.error('Capture error:', error);
      setIsCapturing(false);
      Alert.alert('Error', 'Failed to capture photo. Please try again.');
    }
  };

  const handleHumanityComplete = (result: HumanityCheckResult) => {
    setHumanityResult(result);
    setShowHumanityCheck(false);
    setShowDarkroom(true);
  };

  const handleHumanitySkip = () => {
    setShowHumanityCheck(false);
    setShowDarkroom(true);
  };

  const handleDarkroomComplete = async () => {
    setShowDarkroom(false);
    setIsCapturing(false);

    if (verityScore?.level === 'PURE_RAW') {
      await audioManager.playPureRawAchievement();
    }

    // Navigate to preview
    if (capturedPhoto && photoMetadata && user) {
      const veritasPhoto: VeritasPhoto = {
        id: `photo-${photoMetadata.timestamp}`,
        uri: capturedPhoto.uri,
        metadata: photoMetadata,
        userId: user.id,
        username: user.username,
        userAvatar: user.avatar,
        likes: [],
        comments: [],
        createdAt: photoMetadata.timestamp,
        verityScore,
        humanityCheck: humanityResult || undefined,
        hapticSignature: hapticChallenge?.pattern,
      };

      // Save to daily journal
      await addPhotoToDaily(veritasPhoto);

      navigation.navigate('Preview', { photo: veritasPhoto });
    }
  };

  if (!permission?.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionTitle}>Camera Access Required</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Grant Access</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} mode="picture" facing="back">
        <View style={styles.overlay}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Ionicons name="close" size={28} color="#FFF" />
            </TouchableOpacity>
            <View style={styles.gyroIndicator}>
              <Ionicons
                name="phone-portrait-outline"
                size={16}
                color={detectStationary() ? '#FF6B6B' : '#4CAF50'}
              />
              <Text style={styles.gyroText}>
                {detectStationary() ? 'STATIONARY' : 'ACTIVE'}
              </Text>
            </View>
            <View style={styles.locationIndicator}>
              <Ionicons name="location" size={16} color="#FFF" />
              <Text style={styles.locationText} numberOfLines={1}>
                {cityName}
              </Text>
            </View>
          </View>

          {/* Viewfinder */}
          <View style={styles.viewfinderContainer}>
            <View style={styles.viewfinder}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
            </View>
            <Text style={styles.viewfinderText}>4:5 Polaroid Frame</Text>
          </View>

          {/* Verity Preview */}
          {verityScore && (
            <View style={styles.verityPreview}>
              <Text style={[styles.verityBadge, { color: verityScore.badgeColor }]}>
                {verityScore.badge}
              </Text>
              <Text style={styles.verityScore}>{verityScore.score}/100</Text>
            </View>
          )}

          {/* Shutter */}
          <View style={styles.bottomBar}>
            <View style={styles.infoPill}>
              <Text style={styles.infoText}>
                {hapticChallenge ? getPatternName(hapticChallenge.pattern) : 'Ready'}
              </Text>
            </View>

            <ShutterButton onPress={takePicture} disabled={isCapturing} size={80} />

            <View style={styles.infoPill}>
              <Text style={styles.infoText}>
                {location ? `${location.coords.latitude.toFixed(2)}, ${location.coords.longitude.toFixed(2)}` : 'GPS: --'}
              </Text>
            </View>
          </View>
        </View>
      </CameraView>

      {/* Flash Overlay */}
      <Animated.View style={[styles.flashOverlay, { opacity: flashAnim }]} pointerEvents="none" />

      {/* Haptic Challenge Indicator */}
      {showHapticIndicator && (
        <View style={styles.hapticOverlay}>
          <ActivityIndicator color={COLORS.accent} size="large" />
          <Text style={styles.hapticText}>Verifying physical presence...</Text>
          <Text style={styles.hapticSubtext}>Hold device naturally</Text>
        </View>
      )}

      {/* Modals */}
      <HumanityCheck
        visible={showHumanityCheck}
        onComplete={handleHumanityComplete}
        onSkip={handleHumanitySkip}
      />

      {capturedPhoto && photoMetadata && (
        <Darkroom
          visible={showDarkroom}
          imageUri={capturedPhoto.uri}
          metadata={{ timestamp: photoMetadata.timestamp, cityName: photoMetadata.cityName }}
          onComplete={handleDarkroomComplete}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.ink,
    marginBottom: 16,
  },
  permissionButton: {
    backgroundColor: COLORS.ink,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  permissionButtonText: {
    color: COLORS.paper,
    fontSize: 16,
    fontWeight: '600',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'space-between',
    padding: 20,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 40,
  },
  gyroIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  gyroText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  locationIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  locationText: {
    color: '#FFF',
    fontSize: 12,
    marginLeft: 6,
  },
  hapticOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  hapticText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  hapticSubtext: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    marginTop: 8,
  },
  viewfinderContainer: {
    alignItems: 'center',
  },
  viewfinder: {
    width: width * 0.8,
    height: width * 0.8 * 1.25,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#FFF',
  },
  cornerTL: { top: -2, left: -2, borderTopWidth: 2, borderLeftWidth: 2 },
  cornerTR: { top: -2, right: -2, borderTopWidth: 2, borderRightWidth: 2 },
  cornerBL: { bottom: -2, left: -2, borderBottomWidth: 2, borderLeftWidth: 2 },
  cornerBR: { bottom: -2, right: -2, borderBottomWidth: 2, borderRightWidth: 2 },
  viewfinderText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    marginTop: 12,
    letterSpacing: 2,
  },
  verityPreview: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
    alignSelf: 'center',
  },
  verityBadge: {
    fontSize: 16,
    fontWeight: '700',
  },
  verityScore: {
    color: '#FFF',
    fontSize: 14,
    marginTop: 4,
    fontFamily: 'monospace',
  },
  bottomBar: {
    alignItems: 'center',
    marginBottom: 30,
  },
  infoPill: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    marginVertical: 8,
  },
  infoText: {
    color: '#FFF',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  flashOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFF',
  },
});

export default CameraScreen;
