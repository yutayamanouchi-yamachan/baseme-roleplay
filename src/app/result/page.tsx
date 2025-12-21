'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import ScoreCard from '@/components/ScoreCard';
import FeedbackPanel from '@/components/FeedbackPanel';
import ConversationLog from '@/components/ConversationLog';
import { useSessionStore } from '@/lib/store';

export default function ResultPage() {
  const router = useRouter();
  const [showLog, setShowLog] = useState(false);
  
  const scenario = useSessionStore((state) => state.scenario);
  const persona = useSessionStore((state) => state.persona);
  const conversationLog = useSessionStore((state) => state.conversationLog);
  const evaluationResult = useSessionStore((state) => state.evaluationResult);
  const resetSession = useSessionStore((state) => state.resetSession);

  // 評価結果がない場合はホームにリダイレクト
  useEffect(() => {
    if (!evaluationResult) {
      router.push('/');
    }
  }, [evaluationResult, router]);

  const handleRetry = () => {
    // ペルソナとシナリオは保持して再チャレンジ
    router.push('/roleplay');
  };

  const handleHome = () => {
    resetSession();
    router.push('/');
  };

  if (!evaluationResult || !scenario || !persona) {
    return null;
  }

  return (
    <main className="min-h-screen p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* ヘッダー */}
        <div className="text-center mb-8 animate-slide-down">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 mb-4">
            <span className="text-xl">{scenario.icon}</span>
            <span className="text-white/70">{scenario.name}</span>
            <span className="text-white/30">×</span>
            <span className="text-xl">{persona.icon}</span>
            <span className="text-white/70">{persona.displayName}</span>
          </div>
          
          <h1 className="text-3xl md:text-4xl font-bold text-white">
            練習結果
          </h1>
        </div>

        {/* スコアカード */}
        <div className="mb-8">
          <ScoreCard score={evaluationResult.totalScore} />
        </div>

        {/* フィードバック */}
        <FeedbackPanel evaluation={evaluationResult} />

        {/* アクションボタン */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-10 animate-slide-up delay-700">
          <button
            onClick={() => setShowLog(true)}
            className="btn btn-ghost w-full sm:w-auto"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <span>会話ログを見る</span>
          </button>
          
          <button
            onClick={handleRetry}
            className="btn btn-primary w-full sm:w-auto"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>もう一度練習</span>
          </button>
          
          <button
            onClick={handleHome}
            className="btn btn-accent w-full sm:w-auto"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span>ホームへ戻る</span>
          </button>
        </div>
      </div>

      {/* 会話ログモーダル */}
      <ConversationLog
        messages={conversationLog}
        isOpen={showLog}
        onClose={() => setShowLog(false)}
      />
    </main>
  );
}

