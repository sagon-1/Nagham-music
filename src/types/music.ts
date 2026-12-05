export type MoodCategory =
  | 'all'
  | 'night'
  | 'relax'
  | 'focus'
  | 'energy'
  | 'workout';

export type DrumPattern =
  | 'lofi'
  | 'electronic'
  | 'ambient'
  | 'groove'
  | 'arabic_pulse';

export interface SynthProfile {
  bpm: number;
  waveform: 'triangle' | 'sine' | 'sawtooth';
  filterCutoff: number;
  drumPattern: DrumPattern;
  bassStyle: 'sub' | 'pluck' | 'warm';
  scaleNotes: number[];
  chordProgression: number[][];
  melodyPattern: number[];
}

export type CoverVariant =
  | 'oud'
  | 'waves'
  | 'dunes'
  | 'neon'
  | 'vinyl'
  | 'arch'
  | 'prism'
  | 'eclipse';

export interface LyricLine {
  time: number;
  text: string;
}

export interface Track {
  id: string;
  source?: 'youtube' | 'synth' | 'local';
  platform?: 'ytmusic' | 'youtube';
  youtubeId?: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  plays: string;
  mood: Exclude<MoodCategory, 'all'>;
  genre: string;
  accentColor: string;
  coverImage?: string;
  coverVariant?: CoverVariant;
  lyrics?: LyricLine[];
  synth?: SynthProfile;
  localAudioUrl?: string;
  isLocal?: boolean;
}

export interface Playlist {
  id: string;
  title: string;
  description: string;
  trackIds: string[];
  coverImage?: string;
  coverVariant?: CoverVariant;
  accentColor: string;
  isSystem?: boolean;
  createdAt?: number;
}

export type ActiveTab = 'home' | 'explore' | 'library';
export type RepeatMode = 'off' | 'all' | 'one';
