'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import VoiceInterface from '@/components/VoiceInterface';
import { useSessionStore } from '@/lib/store';
import { useRealtimeSession } from '@/hooks/useRealtimeSession';
import { getMicrophoneSupport } from '@/lib/audio-utils';

export default function RoleplayPage() {
  const router = useRouter();
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentSubtitle, setCurrentSubtitle] = useState('');
  const [currentUserSubtitle, setCurrentUserSubtitle] = useState('');
  const [elapsedTime, setElapsedTime] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const micSupport = getMicrophoneSupport();

  const scenario = useSessionStore((state) => state.scenario);
  const persona = useSessionStore((state) => state.persona);
  const salesPersona = useSessionStore((state) => state.salesPersona);
  const addMessage = useSessionStore((state) => state.addMessage);
  const setEvaluationResult = useSessionStore((state) => state.setEvaluationResult);
  const conversationLog = useSessionStore((state) => state.conversationLog);
  const setIsConnectedInStore = useSessionStore((state) => state.setIsConnected);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const assistantFinalizeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastCommittedAssistantTextRef = useRef<string>('');
  const userFinalizeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pendingUserCommitRef = useRef(false);
  const latestUserTranscriptRef = useRef<string>('');
  const lastCommittedUserTextRef = useRef<string>('');

  // シナリオまたはペルソナが選択されていない場合はリダイレクト
  useEffect(() => {
    if (!scenario || !persona) {
      router.push('/setup');
    }
  }, [scenario, persona, router]);

  // タイマー
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setElapsedTime((prev) => prev + 1);
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const handleAssistantTranscript = useCallback(
    (text: string) => {
      setCurrentSubtitle(text);

      if (assistantFinalizeTimerRef.current) {
        clearTimeout(assistantFinalizeTimerRef.current);
      }

      assistantFinalizeTimerRef.current = setTimeout(() => {
        if (text && text !== lastCommittedAssistantTextRef.current) {
          addMessage({
            role: 'assistant',
            content: text,
            timestamp: new Date(),
          });
          lastCommittedAssistantTextRef.current = text;
        }
      }, 900);
    },
    [addMessage]
  );

  const commitUserUtterance = useCallback(() => {
    const text = latestUserTranscriptRef.current.trim();
    const content = text.length > 0 ? text : '（音声入力）';
    if (content && content !== lastCommittedUserTextRef.current) {
      addMessage({
        role: 'user',
        content,
        timestamp: new Date(),
      });
      lastCommittedUserTextRef.current = content;
    }
    pendingUserCommitRef.current = false;
  }, [addMessage]);

  const scheduleCommitUserUtterance = useCallback(() => {
    if (!pendingUserCommitRef.current) return;
    if (userFinalizeTimerRef.current) {
      clearTimeout(userFinalizeTimerRef.current);
    }
    userFinalizeTimerRef.current = setTimeout(() => {
      commitUserUtterance();
    }, 900);
  }, [commitUserUtterance]);

  const handleUserTranscript = useCallback(
    (text: string) => {
      latestUserTranscriptRef.current = text;
      setCurrentUserSubtitle(text);
      // 録音停止後の最終文字起こしを待つ（pendingの場合のみコミットを遅延）
      scheduleCommitUserUtterance();
    },
    [scheduleCommitUserUtterance],
  );

  const handleRealtimeError = useCallback((msg: string) => {
    setErrorMessage(msg);
  }, []);

  const {
    isConnected,
    isConnecting,
    isTalking,
    startTalking,
    stopTalking,
    disconnect,
  } = useRealtimeSession({
    scenario: scenario?.id ?? '',
    persona: persona?.id ?? '',
    salesPersona: salesPersona,
    onTranscript: handleAssistantTranscript,
    onUserTranscript: handleUserTranscript,
    onAudioActivity: (active) => {
      setIsSpeaking(active);
    },
    onError: handleRealtimeError,
    onConnectionChange: (connected) => {
      setIsConnectedInStore(connected);
    },
  });

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleToggleRecording = useCallback(() => {
    if (isEvaluating) return;
    if (!scenario || !persona) return;

    setErrorMessage(null);

    if (isTalking) {
      pendingUserCommitRef.current = true;
      stopTalking();
      scheduleCommitUserUtterance();
      return;
    }

    // マイクが使えない環境（非セキュア/非対応ブラウザ）では開始しない
    {
      const support = getMicrophoneSupport();
      if (!support.supported) {
        setErrorMessage(support.message || 'マイク入力が利用できません。');
        return;
      }
    }

    // 新しい発話開始
    pendingUserCommitRef.current = false;
    latestUserTranscriptRef.current = '';
    setCurrentUserSubtitle('');
    if (userFinalizeTimerRef.current) {
      clearTimeout(userFinalizeTimerRef.current);
      userFinalizeTimerRef.current = null;
    }

    void startTalking();
  }, [
    isEvaluating,
    scenario,
    persona,
    isTalking,
    stopTalking,
    scheduleCommitUserUtterance,
    startTalking,
  ]);

  const handleEndSession = useCallback(() => {
    if (!scenario || !persona) return;
    if (isEvaluating) return;

    void (async () => {
      try {
        setIsEvaluating(true);
        setErrorMessage(null);

        if (isTalking) {
          stopTalking();
        }

        disconnect();

        const res = await fetch('/api/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scenarioId: scenario.id,
            personaId: persona.id,
            salesPersona: salesPersona,
            conversationLog,
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => null);
          const msg =
            (data && typeof data.error === 'string' && data.error) ||
            '評価の取得に失敗しました';
          throw new Error(msg);
        }

        const data = (await res.json()) as { evaluation?: unknown };
        if (!data || typeof data !== 'object' || !('evaluation' in data)) {
          throw new Error('評価のレスポンスが不正です');
        }

        setEvaluationResult(data.evaluation as any);
        router.push('/result');
      } catch (err: any) {
        setErrorMessage(err?.message || 'セッション終了処理でエラーが発生しました');
      } finally {
        setIsEvaluating(false);
      }
    })();
  }, [
    scenario,
    persona,
    isEvaluating,
    isTalking,
    stopTalking,
    disconnect,
    conversationLog,
    setEvaluationResult,
    router,
  ]);

  // Cleanup
  useEffect(() => {
    return () => {
      try {
        if (assistantFinalizeTimerRef.current) {
          clearTimeout(assistantFinalizeTimerRef.current);
        }
        if (userFinalizeTimerRef.current) {
          clearTimeout(userFinalizeTimerRef.current);
        }
      } catch {
        // ignore
      }
      disconnect();
    };
  }, [disconnect]);

  if (!scenario || !persona) {
    return null;
  }

  return (
    <main className="min-h-screen flex flex-col">
      {/* ヘッダー */}
      <header className="flex items-center justify-between p-4 border-b border-white/10">
        {/* タイマー */}
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 animate-fade-in">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <span className="font-mono text-white font-semibold">
            {formatTime(elapsedTime)}
          </span>
        </div>

        {/* シナリオ・ペルソナ表示 */}
        <div className="flex items-center gap-4">
          {/* 接続ステータス */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-full bg-white/10">
            <span
              className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : isConnecting ? 'bg-yellow-400 animate-pulse' : 'bg-white/30'
                }`}
            />
            <span className="text-xs text-white/60">
              {isConnected ? '接続済み' : isConnecting ? '接続中...' : '未接続'}
            </span>
          </div>

          <div className="text-right hidden md:block">
            <p className="text-xs text-white/40">{scenario.name}</p>
            <p className="text-sm text-white/70">{persona.displayName}</p>
          </div>

          {/* 終了ボタン */}
          <button
            onClick={handleEndSession}
            className="btn btn-ghost text-white/70 hover:text-white hover:bg-red-500/20 border-red-500/30"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span className="hidden md:inline">{isEvaluating ? '評価中...' : '終了'}</span>
          </button>
        </div>
      </header>

      {errorMessage && (
        <div className="p-4 border-b border-white/10 bg-red-500/10">
          <div className="max-w-4xl mx-auto text-sm text-red-200">
            {errorMessage}
            <div className="mt-2 text-xs text-red-200/80">
              - OpenAIキー未設定の場合: `.env.local` に `OPENAI_API_KEY` を設定してください
              {!micSupport.supported && (
                <>
                  <br />
                  - マイクが使えない場合: HTTPS または `http://localhost:3000` で開いてください
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ガイド文 */}
      {conversationLog.length === 0 && !isTalking && (
        <div className="px-4 py-3 bg-[var(--color-primary)]/10 border-b border-[var(--color-primary)]/20">
          <p className="text-center text-sm text-[var(--color-primary)]">
            あなたはBaseMe営業です。まずは挨拶から始めてください（例：「本日はお時間いただきありがとうございます」）
          </p>
        </div>
      )}

      {/* メインコンテンツ */}
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        <VoiceInterface
          isRecording={isTalking}
          isSpeaking={isSpeaking}
          onToggleRecording={handleToggleRecording}
          subtitle={currentSubtitle}
          userSubtitle={isTalking ? currentUserSubtitle : ''}
          personaName={`${persona.displayName}（顧客役）`}
          personaIcon={persona.icon}
          personaImage={persona.image}
          isMicSupported={micSupport.supported}
          micUnsupportedMessage={micSupport.supported ? undefined : micSupport.message}
        />
      </div>

      {/* フッター */}
      <footer className="p-4 text-center">
        <p className="text-xs text-white/30">
          あなた＝BaseMe営業 / AI＝顧客役 | セッション時間の目安: 10〜15分
        </p>
      </footer>
    </main>
  );
}

