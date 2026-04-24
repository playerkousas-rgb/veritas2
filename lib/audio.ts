// Sonic Identity - Audio System for Authentic Experience
export type SoundType =
  | 'shutter_mechanical'
  | 'shutter_soft'
  | 'darkroom_water'
  | 'darkroom_paper'
  | 'darkroom_fan'
  | 'polaroid_eject'
  | 'film_wind'
  | 'achievement_unlock'
  | 'verity_pure_raw';

// Audio configuration
export const AUDIO_ASSETS: Record<SoundType, {
  description: string;
  duration: number;
  volume: number;
  haptic: boolean;
}> = {
  shutter_mechanical: {
    description: 'Leica M6 mechanical shutter - crisp metallic click',
    duration: 0.8,
    volume: 0.9,
    haptic: true,
  },
  shutter_soft: {
    description: 'Soft leaf shutter - gentle whisper',
    duration: 0.3,
    volume: 0.6,
    haptic: true,
  },
  darkroom_water: {
    description: 'Water trickling in darkroom sink',
    duration: 15.0,
    volume: 0.2,
    haptic: false,
  },
  darkroom_paper: {
    description: 'Photo paper being agitated in developer',
    duration: 3.0,
    volume: 0.3,
    haptic: false,
  },
  darkroom_fan: {
    description: 'Safelight ventilation - low frequency hum',
    duration: 10.0,
    volume: 0.15,
    haptic: false,
  },
  polaroid_eject: {
    description: 'Polaroid SX-70 eject mechanism',
    duration: 1.2,
    volume: 0.7,
    haptic: true,
  },
  film_wind: {
    description: 'Film advance lever - satisfying ratchet click',
    duration: 0.4,
    volume: 0.5,
    haptic: true,
  },
  achievement_unlock: {
    description: 'Glass chime with analog synth undertone',
    duration: 2.0,
    volume: 0.8,
    haptic: true,
  },
  verity_pure_raw: {
    description: 'Golden shimmer with camera shutter harmony',
    duration: 1.5,
    volume: 0.85,
    haptic: true,
  },
};

// Audio manager class
class AudioManager {
  private enabled: boolean = true;
  private volume: number = 1.0;

  enable() {
    this.enabled = true;
  }

  disable() {
    this.enabled = false;
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  async play(sound: SoundType): Promise<void> {
    if (!this.enabled) return;

    const config = AUDIO_ASSETS[sound];
    console.log(`[Audio] ${config.description}`);

    // In production, this would play actual audio files
    // For now, we simulate the audio experience
  }

  async playShutter(): Promise<void> {
    await this.play('shutter_mechanical');
  }

  async playDarkroomAmbience(): Promise<void> {
    await this.play('darkroom_fan');
    setTimeout(() => this.play('darkroom_water'), 500);
  }

  async stopDarkroomAmbience(): Promise<void> {
    console.log('[Audio] Stopping darkroom ambience');
  }

  async playPolaroidEject(): Promise<void> {
    await this.play('polaroid_eject');
  }

  async playPureRawAchievement(): Promise<void> {
    await this.play('verity_pure_raw');
    setTimeout(() => this.play('achievement_unlock'), 500);
  }

  async playFilmWind(): Promise<void> {
    await this.play('film_wind');
  }
}

export const audioManager = new AudioManager();

// Sound presets for sequences
export const SOUND_PRESETS = {
  CAPTURE_SEQUENCE: ['film_wind', 'shutter_mechanical'] as SoundType[],
  DARKROOM_SEQUENCE: ['darkroom_fan', 'darkroom_water', 'darkroom_paper'] as SoundType[],
  PURE_RAW_REWARD: ['verity_pure_raw', 'achievement_unlock'] as SoundType[],
};
