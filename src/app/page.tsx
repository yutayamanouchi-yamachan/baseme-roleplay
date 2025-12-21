'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import ScenarioCard from '@/components/ScenarioCard';
import { scenarios } from '@/data/scenarios';
import { useSessionStore } from '@/lib/store';
import { Scenario } from '@/types';

export default function HomePage() {
  const router = useRouter();
  const [selectedScenario, setSelectedScenario] = useState<Scenario | null>(null);
  const setScenario = useSessionStore((state) => state.setScenario);

  const handleScenarioSelect = (scenario: Scenario) => {
    setSelectedScenario(scenario);
  };

  const handleStartSetup = () => {
    if (selectedScenario) {
      setScenario(selectedScenario);
      router.push('/setup');
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8">
      {/* ヘッダー */}
      <div className="text-center mb-12 animate-slide-down">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm mb-6 animate-fade-in">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-sm text-white/70">AI練習モード</span>
        </div>
        
        <h1 className="text-4xl md:text-5xl font-bold mb-4">
          <span className="text-gradient">BaseMe</span>
          <span className="text-white"> 商談練習</span>
        </h1>
        
        <p className="text-lg text-white/60 max-w-lg mx-auto">
          AIが顧客役を演じて、リアルな商談シミュレーションを体験できます。
          まずは練習したいシナリオを選んでください。
        </p>
      </div>

      {/* シナリオカード */}
      <div className="grid md:grid-cols-2 gap-6 max-w-4xl w-full mb-12">
        {scenarios.map((scenario, index) => (
          <ScenarioCard
            key={scenario.id}
            scenario={scenario}
            isSelected={selectedScenario?.id === scenario.id}
            onClick={() => handleScenarioSelect(scenario)}
            delay={index * 150}
          />
        ))}
      </div>

      {/* アクションボタン */}
      <div 
        className={`
          transition-all duration-500 
          ${selectedScenario ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}
        `}
      >
        <button
          onClick={handleStartSetup}
          disabled={!selectedScenario}
          className="btn btn-primary text-lg px-8 py-4 animate-bounce-in"
        >
          <span>次へ進む</span>
          <svg 
            className="w-5 h-5" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={2} 
              d="M13 7l5 5m0 0l-5 5m5-5H6" 
            />
          </svg>
        </button>
      </div>

      {/* フッターヒント */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 animate-fade-in delay-500">
        <p className="text-sm text-white/40 flex items-center gap-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          マイクとスピーカーを使用します
        </p>
      </div>
    </main>
  );
}
