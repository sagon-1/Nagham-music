import { Track } from '../types/music';

type TimeCallback = (currentTime: number, duration: number) => void;
type EndedCallback = () => void;
type StateChangeCallback = (isPlaying: boolean) => void;
type ErrorCallback = (message: string) => void;

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          height?: string;
          width?: string;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: { data: number }) => void;
            onError?: (event: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

class NaghamAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;

  private htmlAudio: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;

  // YouTube IFrame Player state
  private ytHostEl: HTMLElement | null = null;
  private ytPlayer: YTPlayerInstance | null = null;
  private ytReady = false;
  private ytApiLoading: Promise<void> | null = null;
  private pendingYtVideoId: string | null = null;
  private pendingYtAutoPlay = false;
  private ytPollTimer: number | null = null;

  private activeTrack: Track | null = null;
  private isPlayingState = false;
  private volume = 0.85;
  private isMuted = false;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.activeTrack && this.isPlayingState) {
          this.forceBackgroundPlay();
        }
      });
      window.setInterval(() => {
        if (document.hidden && this.activeTrack && this.isPlayingState) {
          this.forceBackgroundPlay();
        }
      }, 350);
    }

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', () => {
          this.play();
          this.onPlayStateChange?.(true);
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          this.pause();
          this.onPlayStateChange?.(false);
        });
        navigator.mediaSession.setActionHandler('stop', () => {
          this.pause();
          this.onPlayStateChange?.(false);
        });
        navigator.mediaSession.setActionHandler('previoustrack', () => {
          // Handled via App level callbacks
        });
        navigator.mediaSession.setActionHandler('nexttrack', () => {
          // Handled via App level callbacks
        });
        navigator.mediaSession.setActionHandler('seekto', (details) => {
          if (typeof details.seekTime === 'number') {
            this.seek(details.seekTime);
          }
        });
      } catch {
        // Ignore
      }
    }
  }

  private forceBackgroundPlay() {
    if (!this.activeTrack || !this.isPlayingState) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    if (this.activeTrack.isLocal && this.htmlAudio && this.htmlAudio.paused) {
      void this.htmlAudio.play().catch(() => undefined);
    }
    if (this.activeTrack.source === 'youtube' && this.ytPlayer && this.ytReady) {
      try {
        const ps = window.YT?.PlayerState;
        if (ps && this.ytPlayer.getPlayerState() !== ps.PLAYING) {
          this.ytPlayer.playVideo();
        }
      } catch {
        // Ignore
      }
    }
  }

  private setMediaPlaybackState(state: 'playing' | 'paused' | 'none') {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // Ignore
    }
  }

  private syncMediaPositionState(currentTime: number, totalDuration: number) {
    if (
      typeof navigator === 'undefined' ||
      !('mediaSession' in navigator) ||
      typeof navigator.mediaSession.setPositionState !== 'function'
    ) {
      return;
    }
    if (!Number.isFinite(totalDuration) || totalDuration <= 0) return;
    const clampedPos = Math.max(0, Math.min(currentTime, totalDuration));
    try {
      navigator.mediaSession.setPositionState({
        duration: totalDuration,
        playbackRate: 1,
        position: clampedPos,
      });
    } catch {
      // Ignore
    }
  }

  // Synth scheduling state
  private synthElapsed = 0;
  private lastTickPerf = 0;
  private stepIndex = 0;
  private nextNoteTime = 0;
  private schedulerTimer: number | null = null;
  private uiRafId: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private onTimeUpdate: TimeCallback | null = null;
  private onEnded: EndedCallback | null = null;
  private onPlayStateChange: StateChangeCallback | null = null;
  private onError: ErrorCallback | null = null;

  public setCallbacks(
    onTime: TimeCallback,
    onEnd: EndedCallback,
    onPlayState?: StateChangeCallback,
    onErr?: ErrorCallback
  ) {
    this.onTimeUpdate = onTime;
    this.onEnded = onEnd;
    this.onPlayStateChange = onPlayState || null;
    this.onError = onErr || null;
  }

  public mountYouTubeHost(el: HTMLElement | null) {
    if (!el || this.ytHostEl === el) return;
    this.ytHostEl = el;
    void this.initYouTubePlayer();
  }

  private loadYouTubeAPI(): Promise<void> {
    if (window.YT?.Player) return Promise.resolve();
    if (this.ytApiLoading) return this.ytApiLoading;

    this.ytApiLoading = new Promise<void>((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve();
      };

      const existing = document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]'
      );
      if (!existing) {
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        document.head.appendChild(script);
      }
    });

    return this.ytApiLoading;
  }

  private async initYouTubePlayer() {
    if (!this.ytHostEl) return;
    await this.loadYouTubeAPI();
    if (!window.YT?.Player || this.ytPlayer || !this.ytHostEl) return;

    const target = document.createElement('div');
    target.style.width = '100%';
    target.style.height = '100%';
    this.ytHostEl.innerHTML = '';
    this.ytHostEl.appendChild(target);

    this.ytPlayer = new window.YT.Player(target, {
      width: '100%',
      height: '100%',
      playerVars: {
        autoplay: 0,
        controls: 1,
        disablekb: 0,
        enablejsapi: 1,
        fs: 1,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        origin: window.location.origin,
      },
      events: {
        onReady: () => {
          this.ytReady = true;
          this.ytPlayer?.setVolume(Math.round(this.volume * 100));
          if (this.isMuted) this.ytPlayer?.mute();
          if (this.pendingYtVideoId) {
            const vid = this.pendingYtVideoId;
            const auto = this.pendingYtAutoPlay;
            this.pendingYtVideoId = null;
            if (auto) {
              this.ytPlayer?.loadVideoById(vid);
            } else {
              this.ytPlayer?.cueVideoById(vid);
            }
          }
        },
        onStateChange: (event) => {
          if (!this.activeTrack || this.activeTrack.source !== 'youtube') return;
          const PS = window.YT?.PlayerState;
          if (!PS) return;

          if (event.data === PS.PLAYING) {
            this.isPlayingState = true;
            this.setMediaPlaybackState('playing');
            this.ytPlayer?.setVolume(Math.round(this.volume * 100));
            if (this.isMuted) {
              this.ytPlayer?.mute();
            } else {
              this.ytPlayer?.unMute();
            }
            this.onPlayStateChange?.(true);
            this.startYouTubePoll();
          } else if (event.data === PS.PAUSED) {
            this.isPlayingState = false;
            this.setMediaPlaybackState('paused');
            this.onPlayStateChange?.(false);
            this.stopYouTubePoll();
          } else if (event.data === PS.ENDED) {
            this.isPlayingState = false;
            this.onPlayStateChange?.(false);
            this.stopYouTubePoll();
            this.onEnded?.();
          }
        },
        onError: () => {
          if (!this.activeTrack || this.activeTrack.source !== 'youtube') return;
          this.isPlayingState = false;
          this.setMediaPlaybackState('paused');
          this.onPlayStateChange?.(false);
          this.stopYouTubePoll();
          this.onError?.('yt_embed_restricted');
        },
      },
    });
  }

  private startYouTubePoll() {
    this.stopYouTubePoll();
    this.ytPollTimer = window.setInterval(() => {
      if (!this.ytPlayer || !this.ytReady || !this.activeTrack) return;
      try {
        const curr = this.ytPlayer.getCurrentTime() || 0;
        const dur = this.ytPlayer.getDuration() || this.activeTrack.duration;
        this.onTimeUpdate?.(curr, dur);
        this.syncMediaPositionState(curr, dur);
      } catch {
        // Ignore transient player state reads
      }
    }, 250);
  }

  private stopYouTubePoll() {
    if (this.ytPollTimer !== null) {
      window.clearInterval(this.ytPollTimer);
      this.ytPollTimer = null;
    }
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.2;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : this.volume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;

      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.28;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.22;

      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1800;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.compressor);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const bufferSize = ctx.sampleRate * 0.5;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(val: number) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.isMuted ? 0 : this.volume,
        this.ctx.currentTime,
        0.02
      );
    }
    if (this.htmlAudio) {
      this.htmlAudio.volume = this.isMuted ? 0 : this.volume;
    }
    if (this.ytPlayer && this.ytReady) {
      this.ytPlayer.setVolume(Math.round(this.volume * 100));
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    this.setVolume(this.volume);
    if (this.ytPlayer && this.ytReady) {
      if (muted) this.ytPlayer.mute();
      else this.ytPlayer.unMute();
    }
  }

  public loadAndPlay(track: Track, autoPlay = true) {
    this.stopInternal();
    this.activeTrack = track;
    this.synthElapsed = 0;
    this.stepIndex = 0;

    if (autoPlay) {
      this.setMediaPlaybackState('playing');
    } else {
      this.setMediaPlaybackState('paused');
    }

    if (track.source === 'youtube' && track.youtubeId) {
      this.onTimeUpdate?.(0, track.duration);
      this.syncMediaPositionState(0, track.duration);
      if (this.ytPlayer && this.ytReady) {
        if (autoPlay) {
          this.ytPlayer.loadVideoById(track.youtubeId);
          this.isPlayingState = true;
          this.startYouTubePoll();
        } else {
          this.ytPlayer.cueVideoById(track.youtubeId);
        }
      } else {
        this.pendingYtVideoId = track.youtubeId;
        this.pendingYtAutoPlay = autoPlay;
        void this.initYouTubePlayer();
      }
    } else if (track.isLocal && track.localAudioUrl) {
      this.setupHtmlAudio(track.localAudioUrl, autoPlay);
    } else if (autoPlay) {
      this.play();
    } else {
      this.onTimeUpdate?.(0, track.duration);
    }

    this.updateMediaSession(track);
  }

  private setupHtmlAudio(url: string, autoPlay: boolean) {
    const ctx = this.ensureContext();
    if (!this.htmlAudio) {
      this.htmlAudio = new Audio();
      this.htmlAudio.crossOrigin = 'anonymous';
      this.htmlAudio.setAttribute('playsinline', 'true');
      this.htmlAudio.preload = 'auto';
      this.htmlAudio.onended = () => {
        this.isPlayingState = false;
        this.onEnded?.();
      };
      this.htmlAudio.ontimeupdate = () => {
        if (this.htmlAudio && this.activeTrack?.isLocal) {
          const dur = Number.isFinite(this.htmlAudio.duration)
            ? this.htmlAudio.duration
            : this.activeTrack.duration;
          this.onTimeUpdate?.(this.htmlAudio.currentTime, dur);
          this.syncMediaPositionState(this.htmlAudio.currentTime, dur);
        }
      };
    }

    if (!this.mediaSource && this.compressor) {
      try {
        this.mediaSource = ctx.createMediaElementSource(this.htmlAudio);
        this.mediaSource.connect(this.compressor);
      } catch {
        // Element already connected
      }
    }

    this.htmlAudio.src = url;
    this.htmlAudio.volume = this.isMuted ? 0 : this.volume;

    if (autoPlay) {
      void this.htmlAudio.play().then(() => {
        this.isPlayingState = true;
        this.setMediaPlaybackState('playing');
      });
    }
  }

  public play() {
    if (!this.activeTrack) return;
    this.setMediaPlaybackState('playing');

    if (this.activeTrack.source === 'youtube' && this.activeTrack.youtubeId) {
      if (this.ytPlayer && this.ytReady) {
        this.ytPlayer.playVideo();
        this.isPlayingState = true;
        this.startYouTubePoll();
      } else {
        this.pendingYtVideoId = this.activeTrack.youtubeId;
        this.pendingYtAutoPlay = true;
        void this.initYouTubePlayer();
      }
      return;
    }

    const ctx = this.ensureContext();

    if (this.activeTrack.isLocal && this.htmlAudio) {
      void this.htmlAudio.play();
      this.isPlayingState = true;
      return;
    }

    if (this.isPlayingState) return;
    this.isPlayingState = true;
    this.lastTickPerf = performance.now();
    this.nextNoteTime = ctx.currentTime + 0.04;

    this.startSynthScheduler();
    this.startTimeLoop();
  }

  public pause() {
    this.isPlayingState = false;
    this.setMediaPlaybackState('paused');

    if (this.activeTrack?.source === 'youtube' && this.ytPlayer && this.ytReady) {
      this.ytPlayer.pauseVideo();
      this.stopYouTubePoll();
      return;
    }
    if (this.activeTrack?.isLocal && this.htmlAudio) {
      this.htmlAudio.pause();
    }
    this.stopTimers();
  }

  public seek(seconds: number) {
    if (!this.activeTrack) return;
    const clamped = Math.max(0, Math.min(seconds, this.activeTrack.duration));

    if (this.activeTrack.source === 'youtube' && this.ytPlayer && this.ytReady) {
      this.ytPlayer.seekTo(clamped, true);
      this.onTimeUpdate?.(clamped, this.activeTrack.duration);
      this.syncMediaPositionState(clamped, this.activeTrack.duration);
      return;
    }

    if (this.activeTrack.isLocal && this.htmlAudio) {
      this.htmlAudio.currentTime = clamped;
      this.onTimeUpdate?.(clamped, this.activeTrack.duration);
      this.syncMediaPositionState(clamped, this.activeTrack.duration);
      return;
    }

    this.synthElapsed = clamped;
    this.lastTickPerf = performance.now();
    if (this.activeTrack.synth) {
      const sixteenthSec = 60 / this.activeTrack.synth.bpm / 4;
      this.stepIndex = Math.floor(clamped / sixteenthSec);
    }
    this.onTimeUpdate?.(clamped, this.activeTrack.duration);
    this.syncMediaPositionState(clamped, this.activeTrack.duration);
  }

  private stopInternal() {
    this.isPlayingState = false;
    this.stopTimers();
    this.stopYouTubePoll();
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // Ignore
      }
    }
  }

  private stopTimers() {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.uiRafId !== null) {
      window.cancelAnimationFrame(this.uiRafId);
      this.uiRafId = null;
    }
  }

  private startTimeLoop() {
    const tick = () => {
      if (
        !this.isPlayingState ||
        !this.activeTrack ||
        this.activeTrack.isLocal ||
        this.activeTrack.source === 'youtube'
      ) {
        return;
      }
      const now = performance.now();
      const dt = (now - this.lastTickPerf) / 1000;
      this.lastTickPerf = now;
      this.synthElapsed += dt;

      if (this.synthElapsed >= this.activeTrack.duration) {
        this.synthElapsed = this.activeTrack.duration;
        this.onTimeUpdate?.(this.synthElapsed, this.activeTrack.duration);
        this.pause();
        this.onEnded?.();
        return;
      }

      this.onTimeUpdate?.(this.synthElapsed, this.activeTrack.duration);
      this.uiRafId = window.requestAnimationFrame(tick);
    };
    this.uiRafId = window.requestAnimationFrame(tick);
  }

  private startSynthScheduler() {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
    }

    const scheduleAheadTime = 0.14;
    this.schedulerTimer = window.setInterval(() => {
      if (!this.isPlayingState || !this.ctx || !this.activeTrack?.synth) return;
      const synth = this.activeTrack.synth;
      const sixteenthSec = 60 / synth.bpm / 4;

      while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
        this.scheduleStep(this.stepIndex, this.nextNoteTime);
        this.nextNoteTime += sixteenthSec;
        this.stepIndex++;
      }
    }, 30);
  }

  private scheduleStep(step: number, time: number) {
    if (!this.ctx || !this.compressor || !this.activeTrack?.synth) return;
    const synth = this.activeTrack.synth;
    const stepInBar = step % 16;
    const barIndex = Math.floor(step / 16) % synth.chordProgression.length;
    const chord = synth.chordProgression[barIndex];
    const sixteenthSec = 60 / synth.bpm / 4;

    if (stepInBar === 0) {
      const chordDur = sixteenthSec * 14.5;
      chord.forEach((freq) => {
        this.triggerPadNote(freq, time, chordDur, synth.filterCutoff);
      });
    }

    const bassFreq = chord[0] / 2;
    if (synth.bassStyle === 'sub') {
      if (stepInBar === 0 || stepInBar === 10) {
        this.triggerBass(bassFreq, time, sixteenthSec * 5, 'sine');
      }
    } else if (synth.bassStyle === 'pluck') {
      if (stepInBar % 4 === 0 || stepInBar === 14) {
        this.triggerBass(bassFreq, time, sixteenthSec * 2.4, 'triangle');
      }
    } else {
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 12) {
        this.triggerBass(bassFreq, time, sixteenthSec * 4, 'triangle');
      }
    }

    const noteOffset = synth.melodyPattern[stepInBar % synth.melodyPattern.length];
    if (noteOffset >= 0 && noteOffset < synth.scaleNotes.length) {
      const phraseShift =
        Math.floor(step / 32) % 2 === 1 && stepInBar % 4 === 2 ? 1 : 0;
      const idx = Math.min(synth.scaleNotes.length - 1, noteOffset + phraseShift);
      const freq = synth.scaleNotes[idx];
      this.triggerLeadNote(
        freq,
        time,
        sixteenthSec * 2.6,
        synth.waveform,
        synth.filterCutoff
      );
    }

    this.triggerDrums(synth.drumPattern, stepInBar, time);
  }

  private triggerPadNote(freq: number, time: number, dur: number, cutoff: number) {
    if (!this.ctx || !this.compressor) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc.detune.setValueAtTime((Math.random() - 0.5) * 6, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 0.72, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.075, time + Math.min(0.28, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    if (this.delayNode) gain.connect(this.delayNode);

    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private triggerBass(
    freq: number,
    time: number,
    dur: number,
    type: OscillatorType
  ) {
    if (!this.ctx || !this.compressor) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(48, freq), time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, time);
    filter.frequency.exponentialRampToValueAtTime(140, time + dur);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.24, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);

    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  private triggerLeadNote(
    freq: number,
    time: number,
    dur: number,
    waveform: OscillatorType,
    cutoff: number
  ) {
    if (!this.ctx || !this.compressor) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = waveform;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 1.4, time);
    filter.frequency.exponentialRampToValueAtTime(cutoff * 0.45, time + dur);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.11, time + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    if (this.delayNode) gain.connect(this.delayNode);

    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private triggerDrums(pattern: string, step: number, time: number) {
    if (pattern === 'ambient') {
      if (step === 0) this.triggerKick(time, 0.14);
      if (step === 8) this.triggerHat(time, 0.025);
      return;
    }

    if (pattern === 'lofi') {
      if (step === 0 || step === 10) this.triggerKick(time, 0.24);
      if (step === 4 || step === 12) this.triggerSnare(time, 0.08);
      if (step % 2 === 0) this.triggerHat(time, step % 4 === 2 ? 0.045 : 0.02);
      return;
    }

    if (pattern === 'arabic_pulse') {
      if (step === 0 || step === 6) this.triggerKick(time, 0.26);
      if (step === 4 || step === 10 || step === 12) this.triggerSnare(time, 0.09);
      if (step % 2 === 0) this.triggerHat(time, 0.03);
      return;
    }

    if (pattern === 'electronic') {
      if (step % 4 === 0) this.triggerKick(time, 0.3);
      if (step === 4 || step === 12) this.triggerSnare(time, 0.11);
      if (step % 2 === 1) this.triggerHat(time, 0.05);
      return;
    }

    if (step === 0 || step === 7 || step === 10) this.triggerKick(time, 0.24);
    if (step === 4 || step === 12) this.triggerSnare(time, 0.095);
    if (step % 2 === 0) this.triggerHat(time, 0.035);
  }

  private triggerKick(time: number, level: number) {
    if (!this.ctx || !this.compressor) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(time);
    osc.stop(time + 0.26);
  }

  private triggerSnare(time: number, level: number) {
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, time);
    filter.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    src.start(time);
    src.stop(time + 0.15);
  }

  private triggerHat(time: number, level: number) {
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    src.start(time);
    src.stop(time + 0.06);
  }

  private updateMediaSession(track: Track) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork: track.coverImage
          ? [
              { src: track.coverImage, sizes: '480x360', type: 'image/jpeg' },
              { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            ]
          : [
              { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
              { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            ],
      });
      this.syncMediaPositionState(0, track.duration);
    } catch {
      // Ignore unsupported environments
    }
  }
}

export const audioEngine = new NaghamAudioEngine();
