import { useCallback, useEffect, useRef, useState } from "react";
import type { AudioLevels } from "../types";

const BPM_POLL = 2000;

export type AudioInputMode = "beat" | "url" | "mic" | "desktop";

export interface AudioEngineOptions {
  input?: AudioInputMode;
  audioUrl?: string;
  audioStartSec?: number;
}

async function fetchBpm(): Promise<number> {
  try {
    const r = await fetch("/api/bpm");
    if (!r.ok) return 128;
    const d = await r.json();
    return d.bpm ?? 128;
  } catch {
    return 128;
  }
}

function createBeatBuffer(
  ctx: AudioContext,
  bpm: number,
  durSec = 4,
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * durSec;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  const samplesPerBeat = Math.round((60 / bpm) * sampleRate);
  for (let i = 0; i < length; i++) {
    const beatPhase = (i % samplesPerBeat) / samplesPerBeat;
    const envelope = Math.exp(-beatPhase * 6);
    data[i] = (Math.random() * 2 - 1) * envelope * 0.85;
  }
  return buffer;
}

function stopSource(node: AudioNode | null) {
  if (!node) return;
  try {
    if ("stop" in node && typeof node.stop === "function") {
      (node as AudioBufferSourceNode).stop();
    }
  } catch {
    /* already stopped */
  }
  try {
    node.disconnect();
  } catch {
    /* */
  }
}

export function useAudioEngine(
  active: boolean,
  options: AudioEngineOptions = {},
) {
  const input = options.input ?? "beat";
  const audioUrl = options.audioUrl ?? "";
  const audioStartSec = options.audioStartSec ?? 0;

  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<AudioNode | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const freqRef = useRef<Uint8Array | null>(null);
  const bpmRef = useRef(128);
  const [levels, setLevels] = useState<AudioLevels>({
    bass: 0,
    mid: 0,
    high: 0,
    beat: 0,
    bpm: 128,
  });

  const rebuildBeat = useCallback((bpm: number) => {
    const ctx = ctxRef.current;
    const analyser = analyserRef.current;
    if (!ctx || !analyser) return;
    stopSource(sourceRef.current);
    sourceRef.current = null;
    const src = ctx.createBufferSource();
    src.buffer = createBeatBuffer(ctx, bpm);
    src.loop = true;
    src.connect(analyser);
    src.start();
    sourceRef.current = src;
  }, []);

  const wireInput = useCallback(async () => {
    const ctx = ctxRef.current;
    const analyser = analyserRef.current;
    if (!ctx || !analyser) return;

    stopSource(sourceRef.current);
    sourceRef.current = null;
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
      } catch {
        /* */
      }
      audioElRef.current = null;
    }
    if (streamRef.current) {
      for (const t of streamRef.current.getTracks()) t.stop();
      streamRef.current = null;
    }

    try {
      if (input === "url" && audioUrl.trim()) {
        const audio = new Audio(audioUrl.trim());
        audio.crossOrigin = "anonymous";
        audio.loop = false;
        audioElRef.current = audio;
        const seek = Math.max(0, audioStartSec);
        if (seek > 0) {
          audio.addEventListener(
            "loadedmetadata",
            () => {
              audio.currentTime = seek;
            },
            { once: true },
          );
        }
        const src = ctx.createMediaElementSource(audio);
        src.connect(analyser);
        analyser.connect(ctx.destination);
        sourceRef.current = src;
        await audio.play();
      } else if (input === "mic") {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        streamRef.current = stream;
        const src = ctx.createMediaStreamSource(stream);
        src.connect(analyser);
        analyser.connect(ctx.destination);
        sourceRef.current = src;
      } else if (input === "desktop") {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          audio: true,
          video: false,
        });
        streamRef.current = stream;
        const src = ctx.createMediaStreamSource(stream);
        src.connect(analyser);
        analyser.connect(ctx.destination);
        sourceRef.current = src;
      } else {
        try {
          analyser.disconnect();
        } catch {
          /* */
        }
        rebuildBeat(bpmRef.current);
      }
    } catch {
      rebuildBeat(bpmRef.current);
    }
  }, [input, audioUrl, audioStartSec, rebuildBeat]);

  useEffect(() => {
    if (!active) return;
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.75;
    analyserRef.current = analyser;
    freqRef.current = new Uint8Array(analyser.frequencyBinCount);
    void wireInput();

    let raf = 0;
    const tick = () => {
      const freq = freqRef.current;
      const a = analyserRef.current;
      if (freq && a) {
        a.getByteFrequencyData(freq as Uint8Array<ArrayBuffer>);
        const n = freq.length;
        let bass = 0;
        let mid = 0;
        let high = 0;
        const bEnd = Math.floor(n * 0.08);
        const mEnd = Math.floor(n * 0.35);
        for (let i = 0; i < bEnd; i++) bass += freq[i];
        for (let i = bEnd; i < mEnd; i++) mid += freq[i];
        for (let i = mEnd; i < n; i++) high += freq[i];
        bass = bass / bEnd / 255;
        mid = mid / (mEnd - bEnd) / 255;
        high = high / (n - mEnd) / 255;
        const beat = Math.min(1, bass * 1.4);
        setLevels({ bass, mid, high, beat, bpm: bpmRef.current });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const poll = async () => {
      const bpm = await fetchBpm();
      if (bpm !== bpmRef.current) {
        bpmRef.current = bpm;
        if (input === "beat") rebuildBeat(bpm);
      }
    };
    poll();
    const iv = setInterval(poll, BPM_POLL);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(iv);
      stopSource(sourceRef.current);
      if (audioElRef.current) {
        try {
          audioElRef.current.pause();
        } catch {
          /* */
        }
      }
      if (streamRef.current) {
        for (const t of streamRef.current.getTracks()) t.stop();
      }
      void ctx.close();
      ctxRef.current = null;
    };
  }, [active, input, rebuildBeat, wireInput]);

  return levels;
}
