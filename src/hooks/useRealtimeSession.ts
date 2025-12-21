'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import type { ConnectionState, RealtimeEvent } from '@/lib/openai-realtime';
import { RealtimeClient } from '@/lib/openai-realtime';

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
  const disableTurnDetectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const resetTranscript = useCallback(() => {
    transcriptRef.current = '';
  }, []);

  const appendTranscriptDelta = useCallback(
    (delta: unknown) => {
      if (typeof delta !== 'string' || delta.length === 0) return;
      transcriptRef.current += delta;
      options.onTranscript?.(transcriptRef.current);
    },
    [options],
  );

  const handleResponse = useCallback(
    (event: RealtimeEvent) => {
      const type = event?.type;
      if (type === 'response.created') {
        resetTranscript();
        return;
      }
      // テキスト出力が有効な場合はここで拾う（output_text.delta は transcript 判定に引っかからない）
      if (type === 'response.output_text.delta') {
        appendTranscriptDelta((event as any)?.delta);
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
        appendTranscriptDelta((event as any)?.delta);
      }
    },
    [appendTranscriptDelta],
  );

  const connect = useCallback(async () => {
    if (clientRef.current) {
      // 既に生成済みなら状態だけ返す（connectはidempotent）
      return;
    }

    resetTranscript();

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
        options.onError?.(err.message || 'Realtime接続でエラーが発生しました');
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
      options.onError?.('Realtime接続に失敗しました。環境変数/ネットワーク設定をご確認ください。');
    }
  }, [options, handleResponse, handleTranscript, resetTranscript]);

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
    options.onConnectionChange?.(false);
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

    // ユーザー操作後に音声出力を解除（autoplay対策）
    client.setEnableAudioOutput(true);
    client.setMuted(false);
    client.enableTurnDetection();
    setIsTalking(true);
  }, [connect]);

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

