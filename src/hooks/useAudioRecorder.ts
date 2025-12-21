'use client';

import { useState, useCallback, useRef } from 'react';
import {
  AudioRecorder,
  float32ToPCM16,
  getMicrophoneSupport,
  normalizeMicrophoneError,
} from '@/lib/audio-utils';

interface UseAudioRecorderOptions {
  onAudioData?: (data: ArrayBuffer) => void;
  onError?: (error: Error) => void;
}

export function useAudioRecorder(options: UseAudioRecorderOptions = {}) {
  const [isRecording, setIsRecording] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);

  const requestPermission = useCallback(async () => {
    try {
      const support = getMicrophoneSupport();
      if (!support.supported) {
        const err = new Error(support.message || 'マイク入力が利用できません。');
        setHasPermission(false);
        if (options.onError) {
          options.onError(err);
        }
        return false;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setHasPermission(true);
      return true;
    } catch (error) {
      const normalized = normalizeMicrophoneError(error);
      console.error('Microphone permission denied:', normalized);
      setHasPermission(false);
      if (options.onError) {
        options.onError(normalized);
      }
      return false;
    }
  }, [options]);

  const startRecording = useCallback(async () => {
    if (recorderRef.current?.getIsRecording()) {
      return;
    }

    const support = getMicrophoneSupport();
    if (!support.supported) {
      const err = new Error(support.message || 'マイク入力が利用できません。');
      setIsRecording(false);
      setHasPermission(false);
      if (options.onError) {
        options.onError(err);
      }
      return;
    }

    const recorder = new AudioRecorder({
      sampleRate: 16000,
      channelCount: 1,
      onDataAvailable: (data) => {
        if (options.onAudioData) {
          const pcm16 = float32ToPCM16(data);
          options.onAudioData(pcm16.buffer as ArrayBuffer);
        }
      },
      onError: (error) => {
        console.error('Recording error:', error);
        setIsRecording(false);
        if (options.onError) {
          options.onError(error);
        }
      },
    });

    try {
      await recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);
      setHasPermission(true);
    } catch (error) {
      const normalized = normalizeMicrophoneError(error);
      console.error('Failed to start recording:', normalized);
      setIsRecording(false);
      setHasPermission(false);
      if (options.onError) {
        options.onError(normalized);
      }
      return;
    }
  }, [options]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current) {
      recorderRef.current.stop();
      recorderRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const toggleRecording = useCallback(async () => {
    if (isRecording) {
      stopRecording();
    } else {
      await startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);

  return {
    isRecording,
    hasPermission,
    requestPermission,
    startRecording,
    stopRecording,
    toggleRecording,
  };
}

