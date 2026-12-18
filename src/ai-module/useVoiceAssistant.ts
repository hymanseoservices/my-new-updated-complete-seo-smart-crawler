import { useCallback, useEffect, useRef, useState } from 'react';
import type { AssistantLanguage, VoiceMode } from '../shared/types';

export type VoiceVisualState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'done';

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: {
    resultIndex: number;
    results: ArrayLike<{
      isFinal: boolean;
      0: { transcript: string };
    }>;
  }) => void) | null;
}

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function mapLanguageToBcp47(language: AssistantLanguage): string {
  switch (language) {
    case 'urdu':
      return 'ur-PK';
    case 'hindi':
      return 'hi-IN';
    case 'english':
      return 'en-US';
    case 'roman-urdu':
    default:
      return 'en-IN';
  }
}

export function useVoiceAssistant(options: {
  voiceMode: VoiceMode;
  language: AssistantLanguage;
  onFinalTranscript: (transcript: string) => void;
  onVoiceError?: (message: string) => void;
}) {
  const { voiceMode, language, onFinalTranscript, onVoiceError } = options;

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [isSupported, setIsSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onFinalRef = useRef(onFinalTranscript);
  const onErrorRef = useRef(onVoiceError);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    onErrorRef.current = onVoiceError;
  }, [onVoiceError]);

  useEffect(() => {
    setIsSupported(Boolean(getSpeechRecognitionConstructor()));
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors when already inactive
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimText('');
  }, []);

  const startListening = useCallback(() => {
    if (voiceMode === 'text') {
      onErrorRef.current?.('Voice input disabled in Text Only mode. Switch to Full or Listen.');
      return;
    }

    // Interrupt support: cancel AI speech immediately if user starts speaking
    stopSpeaking();

    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      setIsSupported(false);
      onErrorRef.current?.('Browser Speech Recognition is best supported in Chrome or Edge.');
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
    }

    const recognition = new Ctor();
    recognition.lang = mapLanguageToBcp47(language);
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setInterimText('');
    };

    recognition.onresult = (event) => {
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const chunk = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalText += chunk;
        } else {
          interim += chunk;
        }
      }
      setInterimText(interim);
      if (finalText.trim()) {
        setInterimText('');
        onFinalRef.current(finalText.trim());
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setInterimText('');
      if (event.error === 'not-allowed') {
        onErrorRef.current?.('Microphone permission denied. Allow mic access in your browser.');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        onErrorRef.current?.(`Voice error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (err) {
      setIsListening(false);
      onErrorRef.current?.(
        err instanceof Error ? err.message : 'Unable to start microphone.'
      );
    }
  }, [language, stopSpeaking, voiceMode]);

  const speak = useCallback(
    (text: string) => {
      if (voiceMode !== 'full') return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const clean = text.replace(/[*_`#>]/g, '').trim();
      if (!clean) return;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = mapLanguageToBcp47(language);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [language, voiceMode]
  );

  const toggleMic = useCallback(() => {
    if (isSpeaking) {
      stopSpeaking();
      startListening();
      return;
    }
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, isSpeaking, startListening, stopListening, stopSpeaking]);

  useEffect(() => {
    if (voiceMode === 'text') {
      stopListening();
      stopSpeaking();
    } else if (voiceMode === 'listen') {
      stopSpeaking();
    }
  }, [stopListening, stopSpeaking, voiceMode]);

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    isSupported,
    isListening,
    isSpeaking,
    interimText,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    toggleMic,
  };
}
