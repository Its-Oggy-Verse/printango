export type SoundId =
  | 'printer-reveal'
  | 'paper-insert'
  | 'roller-engage'
  | 'printing-operation'
  | 'paper-emerge'
  | 'paper-float-whoosh'
  | 'logo-reveal-impact'
  | 'final-transition'
  | 'penguin-footstep'
  | 'penguin-flipper'
  | 'button-click'
  | 'penguin-present';

export interface PlayOptions {
  volume?: number;
  fadeIn?: number;
  fadeOut?: number;
}

interface RecordingSlice {
  offset: number;
  duration: number;
}

const PRINTER_RECORDING_PATH = '/audio/printer-recording.mp3';

// Measured slice timestamps (seconds) within public/audio/printer-recording.mp3
// (total duration: 5.109s, 48kHz stereo; active audio ends ~4.80s).
// Falls back to synthesized WAVs if printer-recording.mp3 is unavailable.
const PRINTER_RECORDING_SLICES: Partial<Record<SoundId, RecordingSlice>> = {
  'printer-reveal': { offset: 0.0, duration: 0.30 },
  'paper-insert': { offset: 0.60, duration: 1.40 },
  'roller-engage': { offset: 0.38, duration: 0.42 },
  'printing-operation': { offset: 2.00, duration: 1.78 },
  'paper-emerge': { offset: 3.65, duration: 1.15 },
};

const FALLBACK_WAV_PATHS: Record<SoundId, string> = {
  'printer-reveal': '/audio/printer-reveal.wav',
  'paper-insert': '/audio/paper-insert.wav',
  'roller-engage': '/audio/roller-engage.wav',
  'printing-operation': '/audio/printing-operation.wav',
  'paper-emerge': '/audio/paper-emerge.wav',
  'paper-float-whoosh': '/audio/paper-float-whoosh.wav',
  'logo-reveal-impact': '/audio/logo-reveal-impact.wav',
  'final-transition': '/audio/final-transition.wav',
  'penguin-footstep': '/audio/penguin-footstep.wav',
  'penguin-flipper': '/audio/penguin-flipper.wav',
  'button-click': '/audio/button-click.wav',
  'penguin-present': '/audio/penguin-present.wav',
};

const SYNTH_ONLY_IDS: SoundId[] = [
  'paper-float-whoosh',
  'logo-reveal-impact',
  'final-transition',
  'penguin-footstep',
  'penguin-flipper',
  'button-click',
  'penguin-present',
];

const ALL_SOUND_IDS = Object.keys(FALLBACK_WAV_PATHS) as SoundId[];

interface ActiveVoice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

class IntroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<SoundId, AudioBuffer>();
  private rawBuffers = new Map<SoundId, ArrayBuffer>();
  private recordingBuffer: AudioBuffer | null = null;
  private recordingRaw: ArrayBuffer | null = null;
  private activeVoices = new Set<ActiveVoice>();
  private preloadPromise: Promise<void> | null = null;
  private unlockPromise: Promise<boolean> | null = null;
  private muted = false;
  private disposed = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.disposed) return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(
        this.muted ? 0 : 1,
        this.ctx.currentTime
      );
      this.masterGain.connect(this.ctx.destination);
    }

    return this.ctx;
  }

  private async decodeArrayBuffer(
    raw: ArrayBuffer
  ): Promise<AudioBuffer | null> {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    try {
      return await ctx.decodeAudioData(raw.slice(0));
    } catch {
      return null;
    }
  }

  private async fetchAndDecodeRecording(): Promise<boolean> {
    try {
      const response = await fetch(PRINTER_RECORDING_PATH);
      if (!response.ok) return false;
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/html')) return false;

      const raw = await response.arrayBuffer();
      if (raw.byteLength < 1024) return false;
      this.recordingRaw = raw;
      const decoded = await this.decodeArrayBuffer(raw);
      if (decoded && decoded.duration > 0.5) {
        this.recordingBuffer = decoded;
        return true;
      }
    } catch {
      // Fall back to synthesized WAVs
    }
    return false;
  }

  private async fetchAndDecodeWav(id: SoundId): Promise<void> {
    if (this.buffers.has(id)) return;
    try {
      const response = await fetch(FALLBACK_WAV_PATHS[id]);
      if (!response.ok) return;
      const raw = await response.arrayBuffer();
      this.rawBuffers.set(id, raw);
      const decoded = await this.decodeArrayBuffer(raw);
      if (decoded) {
        this.buffers.set(id, decoded);
      }
    } catch {
      // Gracefully ignore network/audio errors
    }
  }

  public preload(): Promise<void> {
    this.disposed = false;
    if (this.preloadPromise) {
      return this.preloadPromise;
    }

    this.preloadPromise = (async () => {
      if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
      this.ensureContext();

      const hasRecording = await this.fetchAndDecodeRecording();
      const wavIdsToLoad = hasRecording ? SYNTH_ONLY_IDS : ALL_SOUND_IDS;

      await Promise.all(wavIdsToLoad.map((id) => this.fetchAndDecodeWav(id)));
    })();

    return this.preloadPromise;
  }

  public async unlock(): Promise<boolean> {
    if (this.disposed) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'running') {
      return true;
    }

    if (this.unlockPromise) {
      return this.unlockPromise;
    }

    this.unlockPromise = (async () => {
      if (ctx.state === 'suspended') {
        try {
          await new Promise<void>((resolve) => {
            let settled = false;
            const finish = () => {
              if (!settled) {
                settled = true;
                resolve();
              }
            };
            const timer = window.setTimeout(finish, 200);
            ctx.resume().then(
              () => {
                window.clearTimeout(timer);
                finish();
              },
              () => {
                window.clearTimeout(timer);
                finish();
              }
            );
          });
        } catch {
          return false;
        }
      }

      if (this.recordingRaw && !this.recordingBuffer) {
        const decoded = await this.decodeArrayBuffer(this.recordingRaw);
        if (decoded) this.recordingBuffer = decoded;
      }

      const pendingDecodes: Promise<void>[] = [];
      for (const [id, raw] of this.rawBuffers.entries()) {
        if (!this.buffers.has(id)) {
          pendingDecodes.push(
            this.decodeArrayBuffer(raw).then((decoded) => {
              if (decoded) this.buffers.set(id, decoded);
            })
          );
        }
      }
      if (pendingDecodes.length > 0) {
        await Promise.all(pendingDecodes);
      }

      return ctx.state === 'running';
    })();

    try {
      return await this.unlockPromise;
    } finally {
      this.unlockPromise = null;
    }
  }

  public isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  public play(id: SoundId, opts: PlayOptions = {}): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (this.disposed || !ctx || !master || ctx.state !== 'running') return;

    const slice = PRINTER_RECORDING_SLICES[id];
    const useRecording = Boolean(this.recordingBuffer && slice);

    const buffer = useRecording
      ? this.recordingBuffer
      : this.buffers.get(id) ?? null;
    if (!buffer) return;

    const offset =
      useRecording && slice
        ? Math.max(0, Math.min(slice.offset, Math.max(0, buffer.duration - 0.05)))
        : 0;
    const maxPlayable = Math.max(0.05, buffer.duration - offset);
    const playDuration =
      useRecording && slice
        ? Math.min(slice.duration, maxPlayable)
        : buffer.duration;

    const targetVolume = Math.max(0, Math.min(1.5, opts.volume ?? 1));
    const defaultFadeIn = useRecording ? 0.035 : 0.012;
    const defaultFadeOut = useRecording ? 0.08 : 0;
    const fadeIn = Math.min(
      playDuration * 0.4,
      Math.max(0.005, opts.fadeIn ?? defaultFadeIn)
    );
    const fadeOut = Math.min(
      playDuration * 0.5,
      Math.max(0, opts.fadeOut ?? defaultFadeOut)
    );

    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(targetVolume, now + fadeIn);

    if (fadeOut > 0 && playDuration > fadeOut) {
      const fadeOutStart = now + Math.max(fadeIn, playDuration - fadeOut);
      voiceGain.gain.setValueAtTime(targetVolume, fadeOutStart);
      voiceGain.gain.linearRampToValueAtTime(0.0001, now + playDuration);
    }

    source.connect(voiceGain);
    voiceGain.connect(master);

    const voice: ActiveVoice = { source, gain: voiceGain };
    this.activeVoices.add(voice);

    source.onended = () => {
      this.activeVoices.delete(voice);
      try {
        source.disconnect();
        voiceGain.disconnect();
      } catch {
        // Already disconnected
      }
    };

    if (useRecording) {
      source.start(now, offset, playDuration);
    } else {
      source.start(now);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(muted ? 0 : 1, now + 0.025);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public stopAll(): void {
    const ctx = this.ctx;
    if (!ctx) {
      this.activeVoices.clear();
      return;
    }

    const now = ctx.currentTime;
    const fadeDuration = 0.025;

    for (const voice of this.activeVoices) {
      try {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
        voice.gain.gain.linearRampToValueAtTime(0.0001, now + fadeDuration);
        voice.source.stop(now + fadeDuration + 0.005);
      } catch {
        // Voice may have already stopped
      }
    }

    this.activeVoices.clear();
  }

  public dispose(): void {
    this.disposed = true;
    this.stopAll();
    this.buffers.clear();
    this.rawBuffers.clear();
    this.recordingBuffer = null;
    this.recordingRaw = null;
    this.preloadPromise = null;
    this.unlockPromise = null;

    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      void ctx.close().catch(() => {});
    }
  }
}

export const audioEngine = new IntroAudioEngine();
