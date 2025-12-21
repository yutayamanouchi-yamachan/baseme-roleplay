'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import PersonaSelector from '@/components/PersonaSelector';
import { personas } from '@/data/personas';
import { useSessionStore } from '@/lib/store';
import { Persona } from '@/types';

export default function SetupPage() {
  const router = useRouter();
  const [selectedPersona, setSelectedPersona] = useState<Persona | null>(null);
  const scenario = useSessionStore((state) => state.scenario);
  const setPersona = useSessionStore((state) => state.setPersona);
  const salesPersona = useSessionStore((state) => state.salesPersona);
  const setSalesPersona = useSessionStore((state) => state.setSalesPersona);

  // シナリオが選択されていない場合はホームにリダイレクト
  useEffect(() => {
    if (!scenario) {
      router.push('/');
    }
  }, [scenario, router]);

  const handlePersonaSelect = (persona: Persona) => {
    setSelectedPersona(persona);
  };

  const handleStartRoleplay = () => {
    if (selectedPersona) {
      setPersona(selectedPersona);
      router.push('/roleplay');
    }
  };

  const handleBack = () => {
    router.push('/');
  };

  if (!scenario) {
    return null;
  }

  return (
    <main className="min-h-screen flex flex-col p-8">
      {/* 戻るボタン */}
      <button
        onClick={handleBack}
        className="btn btn-ghost self-start mb-8 animate-fade-in"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        <span>戻る</span>
      </button>

      {/* コンテンツ */}
      <div className="flex-1 flex flex-col items-center justify-center max-w-3xl mx-auto w-full">
        {/* ヘッダー */}
        <div className="text-center mb-10 animate-slide-down">
          {/* 選択中のシナリオ表示 */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--color-primary)]/20 mb-4">
            <span className="text-2xl">{scenario.icon}</span>
            <span className="text-[var(--color-primary)] font-semibold">{scenario.name}</span>
          </div>
          
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">
            顧客ペルソナを選択
          </h1>
          
          <p className="text-white/60 max-w-lg mx-auto">
            練習相手となる顧客のタイプを選んでください。
            それぞれ異なる態度や課題を持っています。
          </p>
        </div>

        {/* ペルソナカード */}
        <div className="w-full space-y-4 mb-10">
          {personas.map((persona, index) => (
            <PersonaSelector
              key={persona.id}
              persona={persona}
              isSelected={selectedPersona?.id === persona.id}
              onClick={() => handlePersonaSelect(persona)}
              delay={index * 100}
            />
          ))}
        </div>

        {/* 営業ペルソナ（ユーザー） */}
        <div className="w-full mb-8 animate-fade-in">
          <div className="card w-full p-5 md:p-6">
            <h2 className="text-lg font-semibold text-white mb-2">
              あなたの営業ペルソナ（カスタム）
            </h2>
            <p className="text-sm text-white/60 mb-4">
              AI（顧客役）が反応する際の前提になります。未入力でも動きますが、状況に合わせて編集してください。
            </p>
            <textarea
              value={salesPersona}
              onChange={(e) => setSalesPersona(e.target.value)}
              rows={6}
              className="w-full rounded-xl bg-white/5 border border-white/10 p-4 text-white/90 placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              placeholder="例）役職、得意領域、口調、今回のゴールなど"
            />
          </div>
        </div>

        {/* アクションボタン */}
        <div 
          className={`
            transition-all duration-500 
            ${selectedPersona ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}
          `}
        >
          <button
            onClick={handleStartRoleplay}
            disabled={!selectedPersona}
            className="btn btn-accent text-lg px-8 py-4 animate-glow"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            <span>練習を開始する</span>
          </button>
        </div>

        {/* ヒント */}
        {selectedPersona && (
          <div className="mt-8 p-4 rounded-xl bg-white/5 border border-white/10 max-w-lg animate-fade-in">
            <p className="text-sm text-white/60 text-center">
              <span className="font-semibold text-white/80">{selectedPersona.displayName}</span>
              は
              <span className="text-white/80"> {selectedPersona.speechStyle} </span>
              で話します。
              <br />
              <span className="text-white/50">
                企業規模: {selectedPersona.companySize}
              </span>
            </p>
          </div>
        )}
      </div>
    </main>
  );
}

