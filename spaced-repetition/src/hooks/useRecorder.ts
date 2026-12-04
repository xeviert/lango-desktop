import { useCallback, useEffect, useRef, useState } from 'react';

const SAMPLE_RATE = 16000;

export type RecorderState = 'idle' | 'starting' | 'recording' | 'decoding';

// Whisper wants mono 16 kHz floats; decoding into a 16 kHz context resamples for us.
async function toMono16k(blob: Blob): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  const out = new Float32Array(decoded.length);
  for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
    const data = decoded.getChannelData(ch);
    for (let i = 0; i < data.length; i++) out[i] += data[i] / decoded.numberOfChannels;
  }
  return out;
}

function describeError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError') return 'Microphone access was blocked. Allow it and try again.';
  if (name === 'NotFoundError') return 'No microphone found.';
  return 'Could not use the microphone.';
}

export function useRecorder(onAudio: (audio: Float32Array) => void, maxSeconds = 12) {
  const [state, setState] = useState<RecorderState>('idle');
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const onAudioRef = useRef(onAudio);
  onAudioRef.current = onAudio;
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const meterRef = useRef<{ ctx: AudioContext; raf: number } | null>(null);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);

  const cleanup = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    if (meterRef.current) {
      cancelAnimationFrame(meterRef.current.raf);
      meterRef.current.ctx.close().catch(() => {});
      meterRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLevel(0);
  }, []);

  const stop = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') rec.stop();
  }, []);

  const start = useCallback(async () => {
    if (recorderRef.current?.state === 'recording') return;
    setError(null);
    setState('starting');
    cancelledRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;

      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      let shown = 0;
      const tick = () => {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const s of samples) sum += s * s;
        const next = Math.min(1, Math.sqrt(sum / samples.length) * 6);
        if (Math.abs(next - shown) > 0.04) setLevel((shown = next));
        if (meterRef.current) meterRef.current.raf = requestAnimationFrame(tick);
      };
      meterRef.current = { ctx, raf: requestAnimationFrame(tick) };

      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        cleanup();
        recorderRef.current = null;
        if (cancelledRef.current) return setState('idle');
        setState('decoding');
        try {
          const audio = await toMono16k(new Blob(chunks, { type: rec.mimeType }));
          setState('idle');
          onAudioRef.current(audio);
        } catch {
          setState('idle');
          setError('Could not read the recording. Try again.');
        }
      };
      rec.start();
      setState('recording');
      timerRef.current = window.setTimeout(stop, maxSeconds * 1000);
    } catch (err) {
      cleanup();
      setState('idle');
      setError(describeError(err));
    }
  }, [cleanup, maxSeconds, stop]);

  useEffect(
    () => () => {
      cancelledRef.current = true;
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      cleanup();
    },
    [cleanup]
  );

  return { state, level, error, start, stop };
}
