import { useCallback, useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';

// The speech-recognition native module isn't inside Expo Go, so load it lazily
// and fall back to "voice unavailable" instead of crashing.
let SR: typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule | null = null;
try {
  SR = require('expo-speech-recognition').ExpoSpeechRecognitionModule;
} catch {
  SR = null;
}

export function voiceSupported() {
  try {
    return !!SR && SR.isRecognitionAvailable();
  } catch {
    return false;
  }
}

/** Nemo reads text aloud. Resolves when finished (or interrupted). */
export function speak(text: string, onStart?: () => void) {
  return new Promise<void>((resolve) => {
    Speech.stop();
    Speech.speak(text.replace(/[^\p{L}\p{N}\s.,!?'’₹-]/gu, ''), {
      language: 'en-IN',
      rate: 1.02,
      pitch: 1.12,
      onStart,
      onDone: () => resolve(),
      onStopped: () => resolve(),
      onError: () => resolve(),
    });
  });
}

export const stopSpeaking = () => Speech.stop();

type Status = 'idle' | 'listening' | 'error';

/**
 * Push-to-talk speech recognition.
 * `transcript` updates live; `onFinal` fires once with the final text.
 */
export function useVoice(onFinal: (text: string) => void) {
  const [status, setStatus] = useState<Status>('idle');
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const finalRef = useRef(onFinal);
  useEffect(() => { finalRef.current = onFinal; }, [onFinal]);
  const latest = useRef('');
  const delivered = useRef(false);

  useEffect(() => {
    if (!SR) return;
    const subs = [
      SR.addListener('result', (e) => {
        const text = e.results[0]?.transcript ?? '';
        latest.current = text;
        setTranscript(text);
        if (e.isFinal && text && !delivered.current) {
          delivered.current = true;
          finalRef.current(text);
        }
      }),
      SR.addListener('end', () => {
        setStatus((s) => (s === 'error' ? s : 'idle'));
        if (!delivered.current && latest.current) {
          delivered.current = true;
          finalRef.current(latest.current);
        }
      }),
      SR.addListener('error', (e) => {
        if (e.error === 'aborted') return;
        setStatus('error');
        setError(
          e.error === 'no-speech' || e.error === 'speech-timeout'
            ? "I didn't hear anything. Tap the mic and try again."
            : e.error === 'not-allowed'
              ? 'Microphone permission is off. You can type your answer instead.'
              : 'Voice input had a hiccup. Try again or type your answer.',
        );
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  const start = useCallback(async () => {
    if (!SR) {
      setStatus('error');
      setError('Voice input is not available on this device. You can type instead.');
      return;
    }
    stopSpeaking();
    const perm = await SR.requestPermissionsAsync();
    if (!perm.granted) {
      setStatus('error');
      setError('Microphone permission is off. You can type your answer instead.');
      return;
    }
    latest.current = '';
    delivered.current = false;
    setTranscript('');
    setError(null);
    setStatus('listening');
    SR.start({ lang: 'en-IN', interimResults: true, continuous: false, addsPunctuation: false });
  }, []);

  const stop = useCallback(() => {
    SR?.stop();
  }, []);

  const cancel = useCallback(() => {
    delivered.current = true;
    SR?.abort();
    setStatus('idle');
  }, []);

  return { status, transcript, error, start, stop, cancel, supported: !!SR };
}
