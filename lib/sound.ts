"use client";

// 사운드 효과 관리 (클라이언트 전용)
type SoundName = 'draw' | 'mark' | 'line' | 'bingo' | 'win' | 'jackpot' | 'click' | 'countdown' | 'phase_change' | 'chat';

interface SoundConfig {
  src: string;
  volume: number;
}

const SOUNDS: Record<SoundName, SoundConfig> = {
  draw: { src: '/sounds/draw.mp3', volume: 0.5 },
  mark: { src: '/sounds/mark.mp3', volume: 0.3 },
  line: { src: '/sounds/line.mp3', volume: 0.6 },
  bingo: { src: '/sounds/bingo.mp3', volume: 0.8 },
  win: { src: '/sounds/win.mp3', volume: 0.8 },
  jackpot: { src: '/sounds/jackpot.mp3', volume: 1.0 },
  click: { src: '/sounds/click.mp3', volume: 0.2 },
  countdown: { src: '/sounds/countdown.mp3', volume: 0.4 },
  phase_change: { src: '/sounds/phase.mp3', volume: 0.5 },
  chat: { src: '/sounds/chat.mp3', volume: 0.2 },
};

class SoundManager {
  private sounds: Map<SoundName, HTMLAudioElement> = new Map();
  private isMuted: boolean = false;
  private masterVolume: number = 1.0;
  private isInitialized: boolean = false;

  init() {
    if (this.isInitialized || typeof window === 'undefined') return;

    Object.entries(SOUNDS).forEach(([name, config]) => {
      try {
        const audio = new Audio(config.src);
        audio.volume = config.volume * this.masterVolume;
        audio.preload = 'auto';
        this.sounds.set(name as SoundName, audio);
      } catch (e) {
        console.warn(`Failed to load sound: ${name}`);
      }
    });

    this.isInitialized = true;
  }

  play(name: SoundName) {
    if (this.isMuted || typeof window === 'undefined') return;

    const sound = this.sounds.get(name);
    if (sound) {
      sound.currentTime = 0;
      sound.play().catch(() => {});
    }
  }

  setMuted(muted: boolean) {
    this.isMuted = muted;
  }

  toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  setVolume(volume: number) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    this.sounds.forEach((audio, name) => {
      const config = SOUNDS[name];
      audio.volume = config.volume * this.masterVolume;
    });
  }

  getMuted(): boolean {
    return this.isMuted;
  }

  getVolume(): number {
    return this.masterVolume;
  }
}

// 싱글톤 인스턴스
let soundManager: SoundManager | null = null;

export function getSoundManager(): SoundManager {
  if (!soundManager) {
    soundManager = new SoundManager();
  }
  return soundManager;
}

export function playSound(name: SoundName) {
  getSoundManager().play(name);
}

export function initSounds() {
  getSoundManager().init();
}

export function setMuted(muted: boolean) {
  getSoundManager().setMuted(muted);
}

export function toggleMute(): boolean {
  return getSoundManager().toggleMute();
}

export function setVolume(volume: number) {
  getSoundManager().setVolume(volume);
}
