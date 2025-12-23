'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import type { ConnectionState, RealtimeEvent } from '@/lib/openai-realtime';
import { RealtimeClient } from '@/lib/openai-realtime';

function extractErrorText(details: unknown): string | null {
  if (!details) return null;
  if (typeof details === 'string') return details;
  if (typeof details !== 'object') return null;
  const record = details as Record<string, unknown>;
  // Prefer nested details when present (e.g. our API returns { error, details, status })
  if ('details' in record) {
    const nested = extractErrorText(record.details);
    if (nested) return nested;
  }

  // Common OpenAI error payload: { error: { message, type, ... } }
  if ('error' in record && record.error && typeof record.error === 'object') {
    const openaiErr = record.error as Record<string, unknown>;
    if (typeof openaiErr.message === 'string' && openaiErr.message.trim().length > 0) {
      return openaiErr.message;
    }
  }

  if (typeof record.error === 'string' && record.error.trim().length > 0) return record.error;
  if (typeof record.message === 'string' && record.message.trim().length > 0) return record.message;
  try {
    const json = JSON.stringify(details);
    return json.length > 0 ? json : null;
  } catch {
    return null;
  }
}

function formatRealtimeError(err: unknown): string {
  if (!(err instanceof Error)) {
    return 'Realtime接続に失敗しました。';
  }

  const record = err as Error & { status?: unknown; details?: unknown };
  const status = typeof record.status === 'number' ? record.status : null;
  const detailsText = extractErrorText(record.details);

  let headline = 'Realtime接続に失敗しました。';
  if (typeof err.message === 'string' && err.message.trim().length > 0) {
    if (err.message.includes('Failed to create realtime session')) {
      headline = 'Realtimeセッションの作成に失敗しました。';
    } else if (err.message.includes('Realtime WebRTC negotiation failed')) {
      headline = 'Realtime WebRTCの接続交渉に失敗しました。';
    } else if (err.message.includes('missing a client secret')) {
      headline = 'Realtimeセッションのレスポンスに client secret が含まれていません。';
    } else {
      headline = err.message;
    }
  }

  const parts: string[] = [headline];
  if (status !== null) parts.push(`status:${status}`);
  if (detailsText) parts.push(`details:${detailsText}`);
  return parts.join(' / ');
}

interface UseRealtimeSessionOptions {
  /**
   * 互換のため残しているが、WebRTC直結方式では未使用
   */
  sessionId?: string;
  scenario: string; // scenarioId
  persona: string; // personaId（顧客ペルソナ）
  /**
   * 営業側ペルソナ（カスタム入力）。AI（顧客）が応答する際の前提として使う。
   */
  salesPersona?: string;
  voice?: string;
  /**
   * 互換のため残しているが、WebRTC直結方式では未使用（サーバ側でsystem promptを生成）
   */
  instructions?: string;
  onTranscript?: (text: string) => void;
  /**
   * ユーザー（営業）側の入力音声の文字起こし（Realtime input_audio_transcription）
   */
  onUserTranscript?: (text: string) => void;
  onError?: (error: string) => void;
  onConnectionChange?: (connected: boolean) => void;
  onAudioActivity?: (active: boolean) => void;
  onPeerStateChange?: (state: {
    iceConnectionState?: string;
    signalingState?: string;
  }) => void;
  onLatency?: (latencyMs: number) => void;
}

export function useRealtimeSession(options: UseRealtimeSessionOptions) {
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [isTalking, setIsTalking] = useState(false);
  const [latency, setLatency] = useState<number | null>(null);
  const clientRef = useRef<RealtimeClient | null>(null);
  const transcriptRef = useRef<string>('');
  const userTranscriptRef = useRef<string>('');
  const onConnectionChangeRef = useRef<UseRealtimeSessionOptions['onConnectionChange']>(
    options.onConnectionChange,
  );
  const onUserTranscriptRef = useRef<UseRealtimeSessionOptions['onUserTranscript']>(
    options.onUserTranscript,
  );
  const disableTurnDetectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(() => {
    onConnectionChangeRef.current = options.onConnectionChange;
  }, [options.onConnectionChange]);

  useEffect(() => {
    onUserTranscriptRef.current = options.onUserTranscript;
  }, [options.onUserTranscript]);

  const resetTranscript = useCallback(() => {
    transcriptRef.current = '';
  }, []);

  const resetUserTranscript = useCallback(() => {
    userTranscriptRef.current = '';
    onUserTranscriptRef.current?.('');
  }, []);

  const appendTranscriptDelta = useCallback(
    (delta: unknown) => {
      if (typeof delta !== 'string' || delta.length === 0) return;
      transcriptRef.current += delta;
      options.onTranscript?.(transcriptRef.current);
    },
    [options],
  );

  const setUserTranscript = useCallback((text: unknown) => {
    if (typeof text !== 'string') return;
    userTranscriptRef.current = text;
    onUserTranscriptRef.current?.(userTranscriptRef.current);
  }, []);

  const appendUserTranscriptDelta = useCallback((delta: unknown) => {
    if (typeof delta !== 'string' || delta.length === 0) return;
    userTranscriptRef.current += delta;
    onUserTranscriptRef.current?.(userTranscriptRef.current);
  }, []);

  const handleResponse = useCallback(
    (event: RealtimeEvent) => {
      const type = event?.type;
      if (type === 'response.created') {
        resetTranscript();
        return;
      }
      // テキスト出力が有効な場合はここで拾う（output_text.delta は transcript 判定に引っかからない）
      if (type === 'response.output_text.delta') {
        appendTranscriptDelta(event.delta);
      }
    },
    [appendTranscriptDelta, resetTranscript],
  );

  const handleTranscript = useCallback(
    (event: RealtimeEvent) => {
      const type = event?.type;
      if (
        type === 'response.output_audio_transcript.delta' ||
        type === 'response.audio_transcript.delta'
      ) {
        appendTranscriptDelta(event.delta);
        return;
      }

      // Some server event shapes (e.g. conversation.updated) carry transcript text inside `delta`
      if (event.delta && typeof event.delta === 'object') {
        const deltaRecord = event.delta as Record<string, unknown>;
        const deltaTranscript =
          (deltaRecord.transcript as unknown) ?? (deltaRecord.transcription as unknown);
        if (typeof deltaTranscript === 'string' && deltaTranscript.length > 0) {
          const role = (event as unknown as { item?: { role?: unknown } })?.item?.role;
          if (role === 'assistant') {
            appendTranscriptDelta(deltaTranscript);
            return;
          }
          if (role === 'user') {
            appendUserTranscriptDelta(deltaTranscript);
            return;
          }
        }
      }

      // User input transcription events
      if (typeof type === 'string') {
        const looksLikeUserTranscription =
          type.includes('input_audio_transcription') ||
          type.includes('input_audio_transcript') ||
          (type.includes('transcription') && !type.startsWith('response.'));
        if (looksLikeUserTranscription) {
          const record = event as unknown as Record<string, unknown>;
          if (typeof record.transcript === 'string' && record.transcript.length > 0) {
            setUserTranscript(record.transcript);
            return;
          }
          if (typeof record.text === 'string' && record.text.length > 0) {
            setUserTranscript(record.text);
            return;
          }
          if (typeof record.delta === 'string' && record.delta.length > 0) {
            appendUserTranscriptDelta(record.delta);
            return;
          }
          if (record.transcription && typeof record.transcription === 'object') {
            const t = record.transcription as Record<string, unknown>;
            if (typeof t.text === 'string' && t.text.length > 0) {
              setUserTranscript(t.text);
              return;
            }
            if (typeof t.transcript === 'string' && t.transcript.length > 0) {
              setUserTranscript(t.transcript);
              return;
            }
          }
        }
      }
    },
    [appendTranscriptDelta, appendUserTranscriptDelta, setUserTranscript],
  );

  const connect = useCallback(async () => {
    if (clientRef.current) {
      // 既に生成済みなら状態だけ返す（connectはidempotent）
      return;
    }

    resetTranscript();
    resetUserTranscript();

    const client = new RealtimeClient({
      onConnectionStateChange: (state) => {
        setConnectionState(state);
        options.onConnectionChange?.(state === 'connected');
      },
      onResponse: handleResponse,
      onTranscript: handleTranscript,
      onAudioActivity: (active) => {
        options.onAudioActivity?.(active);
      },
      onPeerStateChange: (state) => {
        options.onPeerStateChange?.(state);
      },
      onLatency: (ms) => {
        setLatency(ms);
        options.onLatency?.(ms);
      },
      onPermissionDenied: () => {
        options.onError?.('マイク権限が拒否されました。ブラウザの設定から許可してください。');
      },
      onError: (err) => {
        options.onError?.(formatRealtimeError(err));
      },
    });

    // タップして話す前提のため、初期はミュート + 音声出力OFF（ユーザー操作でONにする）
    client.setMuted(true);
    client.setEnableAudioOutput(false);

    try {
      await client.connect({
        scenarioId: options.scenario,
        personaId: options.persona,
        salesPersona: options.salesPersona,
        voice: options.voice,
      });
      clientRef.current = client;
    } catch (error) {
      console.error('Failed to connect:', error);
      client.disconnect();
      clientRef.current = null;
      setConnectionState('error');
      options.onConnectionChange?.(false);
      options.onError?.(formatRealtimeError(error));
    }
  }, [options, handleResponse, handleTranscript, resetTranscript, resetUserTranscript]);

  const disconnect = useCallback(() => {
    if (clientRef.current) {
      if (disableTurnDetectionTimerRef.current) {
        clearTimeout(disableTurnDetectionTimerRef.current);
        disableTurnDetectionTimerRef.current = null;
      }
      clientRef.current.disconnect();
      clientRef.current = null;
    }
    setIsTalking(false);
    setLatency(null);
    setConnectionState('idle');
    onConnectionChangeRef.current?.(false);
  }, []);

  const startTalking = useCallback(async () => {
    if (disableTurnDetectionTimerRef.current) {
      clearTimeout(disableTurnDetectionTimerRef.current);
      disableTurnDetectionTimerRef.current = null;
    }
    if (!clientRef.current) {
      await connect();
    }
    const client = clientRef.current;
    if (!client) return;

    resetUserTranscript();

    // ユーザー操作後に音声出力を解除（autoplay対策）
    client.setEnableAudioOutput(true);
    client.setMuted(false);
    client.enableTurnDetection();
    setIsTalking(true);
  }, [connect, resetUserTranscript]);

  const stopTalking = useCallback(() => {
    const client = clientRef.current;
    if (!client) {
      setIsTalking(false);
      return;
    }

    client.setMuted(true);
    setIsTalking(false);

    // 直後にturn_detectionを落とすと、発話終端処理が走らないケースがあるため少し遅延
    if (disableTurnDetectionTimerRef.current) {
      clearTimeout(disableTurnDetectionTimerRef.current);
    }
    disableTurnDetectionTimerRef.current = setTimeout(() => {
      try {
        client.disableTurnDetection();
      } catch {
        // ignore
      }
    }, 900);
  }, []);

  // クリーンアップ
  useEffect(() => {
    return () => {
      if (clientRef.current) {
        clientRef.current.disconnect();
      }
    };
  }, []);

  return {
    connectionState,
    isConnected: connectionState === 'connected',
    isConnecting: connectionState === 'connecting',
    isTalking,
    latency,
    connect,
    disconnect,
    startTalking,
    stopTalking,
  };
}

