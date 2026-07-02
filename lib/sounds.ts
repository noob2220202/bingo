"use client";

import { Howl, Howler } from 'howler';

// 사운드 파일 경로 (public/sounds/)
const SOUND_FILES = {
  // 게임 사운드
  ball_draw: '/sounds/ball-draw.mp3',
  number_marked: '/sounds/number-marked.mp3',
  line_complete: '/sounds/line-complete.mp3',
  bingo: '/sounds/bingo.mp3',
  jackpot: '/sounds/jackpot.mp3',
  
  // UI 사운드
  click: '/sounds/click.mp3',
  hover: '/sounds/hover.mp3',
  success: '/sounds/success.mp3',
  error: '/sounds/error.mp3',
  notification: '/sounds/notification.mp3',
  
  // 배경 음악
  bgm_lobby: '/sounds/bgm-lobby.mp3',
  bgm_game: '/sounds/bgm-game.mp3',
  
  // 타이머 사운드
  countdown: '/sounds/countdown.mp3',
  timer_warning: '/sounds/timer-warning.mp3',
  timer_urgent: '/sounds/timer-urgent.mp3',
};

type SoundName = keyof typeof SOUND_FILES;

// 사운드 캐시
const soundCache: Map<SoundName, Howl> = new Map();

// 사운드 로드
function loadSound(name: SoundName): Howl {
  if (soundCache.has(name)) {
    return soundCache.get(name)!;
  }

  const sound = new Howl({
    src: [SOUND_FILES[name]],
    preload: true,
    volume: name.startsWith('bgm_') ? 0.3 : 0.7,
    loop: name.startsWith('bgm_'),
  });

  soundCache.set(name, sound);
  return sound;
}

// 사운드 매니저 클래스
class SoundManager {
  private isMuted = false;
  private masterVolume = 1;
  private sfxVolume = 0.7;
  private bgmVolume = 0.3;
  private currentBGM: Howl | null = null;

  constructor() {
    // 브라우저에서 저장된 설정 로드
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('soundSettings');
      if (saved) {
        const settings = JSON.parse(saved);
        this.isMuted = settings.isMuted ?? false;
        this.masterVolume = settings.masterVolume ?? 1;
        this.sfxVolume = settings.sfxVolume ?? 0.7;
        this.bgmVolume = settings.bgmVolume ?? 0.3;
      }
      Howler.volume(this.isMuted ? 0 : this.masterVolume);
    }
  }

  // 설정 저장
  private saveSettings() {
    if (typeof window !== 'undefined') {
      localStorage.setItem('soundSettings', JSON.stringify({
        isMuted: this.isMuted,
        masterVolume: this.masterVolume,
        sfxVolume: this.sfxVolume,
        bgmVolume: this.bgmVolume,
      }));
    }
  }

  // 효과음 재생
  play(name: SoundName) {
    if (this.isMuted) return;
    
    try {
      const sound = loadSound(name);
      sound.volume(name.startsWith('bgm_') ? this.bgmVolume : this.sfxVolume);
      sound.play();
    } catch (error) {
      console.warn(`[Sound] Failed to play: ${name}`, error);
    }
  }

  // BGM 재생
  playBGM(name: 'bgm_lobby' | 'bgm_game') {
    if (this.currentBGM) {
      this.currentBGM.stop();
    }
    
    if (this.isMuted) return;

    try {
      const sound = loadSound(name);
      sound.volume(this.bgmVolume);
      sound.play();
      this.currentBGM = sound;
    } catch (error) {
      console.warn(`[Sound] Failed to play BGM: ${name}`, error);
    }
  }

  // BGM 중지
  stopBGM() {
    if (this.currentBGM) {
      this.currentBGM.stop();
      this.currentBGM = null;
    }
  }

  // 음소거 토글
  toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    Howler.volume(this.isMuted ? 0 : this.masterVolume);
    this.saveSettings();
    return this.isMuted;
  }

  // 음소거 상태
  getMuted(): boolean {
    return this.isMuted;
  }

  // 마스터 볼륨 설정
  setMasterVolume(volume: number) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (!this.isMuted) {
      Howler.volume(this.masterVolume);
    }
    this.saveSettings();
  }

  // SFX 볼륨 설정
  setSFXVolume(volume: number) {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.saveSettings();
  }

  // BGM 볼륨 설정
  setBGMVolume(volume: number) {
    this.bgmVolume = Math.max(0, Math.min(1, volume));
    if (this.currentBGM) {
      this.currentBGM.volume(this.bgmVolume);
    }
    this.saveSettings();
  }

  // 모든 사운드 프리로드
  preloadAll() {
    Object.keys(SOUND_FILES).forEach((name) => {
      loadSound(name as SoundName);
    });
  }
}

// 싱글톤 인스턴스
let soundManagerInstance: SoundManager | null = null;

export function getSoundManager(): SoundManager {
  if (!soundManagerInstance) {
    soundManagerInstance = new SoundManager();
  }
  return soundManagerInstance;
}

// 편의 함수들
export function playSound(name: SoundName) {
  getSoundManager().play(name);
}

export function playBGM(name: 'bgm_lobby' | 'bgm_game') {
  getSoundManager().playBGM(name);
}

export function stopBGM() {
  getSoundManager().stopBGM();
}

export function toggleMute(): boolean {
  return getSoundManager().toggleMute();
}

export function isMuted(): boolean {
  return getSoundManager().getMuted();
}

// 게임 사운드 헬퍼
export const GameSounds = {
  ballDraw: () => playSound('ball_draw'),
  numberMarked: () => playSound('number_marked'),
  lineComplete: () => playSound('line_complete'),
  bingo: () => playSound('bingo'),
  jackpot: () => playSound('jackpot'),
  countdown: () => playSound('countdown'),
  timerWarning: () => playSound('timer_warning'),
  timerUrgent: () => playSound('timer_urgent'),
};

// UI 사운드 헬퍼
export const UISounds = {
  click: () => playSound('click'),
  hover: () => playSound('hover'),
  success: () => playSound('success'),
  error: () => playSound('error'),
  notification: () => playSound('notification'),
};
