declare module 'howler' {
  export class Howl {
    constructor(options: {
      src: string | string[];
      volume?: number;
      loop?: boolean;
      autoplay?: boolean;
      mute?: boolean;
      sprite?: { [key: string]: [number, number] };
      rate?: number;
      pool?: number;
      format?: string[];
      html5?: boolean;
      preload?: boolean;
      onload?: () => void;
      onloaderror?: (id: number, error: any) => void;
      onplayerror?: (id: number, error: any) => void;
      onplay?: (id: number) => void;
      onend?: (id: number) => void;
      onpause?: (id: number) => void;
      onstop?: (id: number) => void;
      onmute?: (id: number) => void;
      onvolume?: (id: number) => void;
      onrate?: (id: number) => void;
      onseek?: (id: number) => void;
      onfade?: (id: number) => void;
      onunlock?: () => void;
    });
    play(spriteOrId?: string | number): number;
    pause(id?: number): this;
    stop(id?: number): this;
    mute(muted?: boolean, id?: number): this | boolean;
    volume(volume?: number, id?: number): this | number;
    fade(from: number, to: number, duration: number, id?: number): this;
    rate(rate?: number, id?: number): this | number;
    seek(seek?: number, id?: number): this | number;
    loop(loop?: boolean, id?: number): this | boolean;
    state(): 'unloaded' | 'loading' | 'loaded';
    playing(id?: number): boolean;
    duration(id?: number): number;
    on(event: string, callback: Function, id?: number): this;
    once(event: string, callback: Function, id?: number): this;
    off(event: string, callback?: Function, id?: number): this;
    load(): this;
    unload(): void;
  }

  export class Howler {
    static mute(muted: boolean): typeof Howler;
    static volume(volume?: number): typeof Howler | number;
    static codecs(ext: string): boolean;
    static unload(): typeof Howler;
    static usingWebAudio: boolean;
    static html5PoolSize: number;
    static noAudio: boolean;
    static autoUnlock: boolean;
    static autoSuspend: boolean;
    static ctx: AudioContext;
    static masterGain: GainNode;
  }
}
