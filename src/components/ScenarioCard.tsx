'use client';

import { Scenario } from '@/types';

interface ScenarioCardProps {
  scenario: Scenario;
  isSelected: boolean;
  onClick: () => void;
  delay?: number;
}

export default function ScenarioCard({
  scenario,
  isSelected,
  onClick,
  delay = 0,
}: ScenarioCardProps) {
  return (
    <button
      onClick={onClick}
      className={`
        card w-full text-left transition-all duration-300
        animate-scale-in opacity-0
        ${isSelected ? 'card-selected' : ''}
      `}
      style={{ animationDelay: `${delay}ms` }}
    >
      {/* アイコン */}
      <div className="text-5xl mb-4 animate-bounce-in" style={{ animationDelay: `${delay + 200}ms` }}>
        {scenario.icon}
      </div>
      
      {/* タイトル */}
      <h3 className="text-2xl font-bold mb-2 text-white">
        {scenario.name}
      </h3>
      
      {/* 説明 */}
      <p className="text-white/70 mb-4">
        {scenario.description}
      </p>
      
      {/* 目標リスト */}
      <div className="space-y-2">
        <p className="text-sm font-semibold text-white/50 uppercase tracking-wide">
          練習の目標
        </p>
        <ul className="space-y-1">
          {scenario.objectives.slice(0, 3).map((objective, index) => (
            <li
              key={index}
              className="flex items-start gap-2 text-sm text-white/60"
            >
              <span className="text-[var(--color-primary)] mt-1">•</span>
              {objective}
            </li>
          ))}
        </ul>
      </div>
      
      {/* 選択インジケーター */}
      <div className={`
        mt-6 py-3 rounded-lg text-center font-semibold transition-all duration-300
        ${isSelected 
          ? 'bg-[var(--color-primary)] text-white' 
          : 'bg-white/10 text-white/70 group-hover:bg-white/20'
        }
      `}>
        {isSelected ? '✓ 選択中' : 'このシナリオを選ぶ'}
      </div>
    </button>
  );
}

