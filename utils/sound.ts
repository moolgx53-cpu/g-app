let sharedAudioCtx: AudioContext | null = null;
let cachedNotificationAudio: HTMLAudioElement | null = null;

const NOTIFICATION_SOUND_URL = '/sounds/oriana-notification.wav';

const getAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
  }
  return sharedAudioCtx;
};

const getNotificationAudio = (): HTMLAudioElement | null => {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!cachedNotificationAudio) {
    const audio = new Audio(NOTIFICATION_SOUND_URL);
    audio.preload = 'auto';
    audio.volume = 1.0;
    cachedNotificationAudio = audio;
  }
  return cachedNotificationAudio;
};

const resumeAudioContextSafely = async (ctx: AudioContext, timeoutMs = 300): Promise<boolean> => {
  if (ctx.state === 'running') return true;
  if (ctx.state !== 'suspended') return false;
  try {
    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    return false;
  }
  return (ctx.state as AudioContextState) === 'running';
};

export const unlockNotificationAudio = async (): Promise<boolean> => {
  getNotificationAudio();
  const ctx = getAudioContext();
  if (!ctx) return Boolean(cachedNotificationAudio);
  return resumeAudioContextSafely(ctx);
};

const playWebAudioFallbackChime = async (): Promise<void> => {
  const ctx = getAudioContext();
  if (!ctx) return;

  const isRunning = await resumeAudioContextSafely(ctx);
  if (!isRunning) return;

  const now = ctx.currentTime;
  const notes = [880, 1174.66]; // A5 -> D6 chime
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.12;
    const fundamental = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();
    const harmonicGain = ctx.createGain();

    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(freq, start);

    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, start);
    harmonicGain.gain.setValueAtTime(0.18, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.45, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

    fundamental.connect(gain);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(gain);
    gain.connect(ctx.destination);

    fundamental.start(start);
    harmonic.start(start);
    fundamental.stop(start + 0.3);
    harmonic.stop(start + 0.3);
  });
};

export const playNotificationChime = async (): Promise<void> => {
  try {
    const baseAudio = getNotificationAudio();
    if (baseAudio) {
      try {
        const playable = baseAudio.paused
          ? baseAudio
          : (baseAudio.cloneNode(true) as HTMLAudioElement);
        playable.volume = 1.0;
        playable.currentTime = 0;
        await playable.play();
        return;
      } catch {
        // Fall through to Web Audio API synthesis fallback
      }
    }

    await playWebAudioFallbackChime();
  } catch (e) {
    console.log('Audio play failed (interaction needed):', e);
  }
};
