'use client';

import { Persona } from '@/types';
import Image from 'next/image';

interface PersonaSelectorProps {
  persona: Persona;
  isSelected: boolean;
  onClick: () => void;
  delay?: number;
}

export default function PersonaSelector({
  persona,
  isSelected,
  onClick,
  delay = 0,
}: PersonaSelectorProps) {
  return (
    <button
      onClick={onClick}
      className={`
        card w-full text-left transition-all duration-300
        animate-slide-up opacity-0
        ${isSelected ? 'card-selected ring-2 ring-[var(--color-primary)]' : ''}
      `}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start gap-4">
        {/* アイコン */}
        {/* アイコンまたは画像 */}
        <div
          className={`
            relative w-16 h-16 rounded-xl overflow-hidden bg-white/10
            transition-transform duration-300 flex items-center justify-center shrink-0
            ${isSelected ? 'animate-bounce-in ring-2 ring-white/50' : ''}
          `}
        >
          {persona.image ? (
            <Image
              src={persona.image}
              alt={persona.name}
              fill
              className="object-cover"
            />
          ) : (
            <span className="text-4xl">{persona.icon}</span>
          )}
        </div>

        {/* コンテンツ */}
        <div className="flex-1">
          {/* タイトル */}
          <h3 className="text-xl font-bold text-white mb-1">
            {persona.name}
          </h3>

          {/* ペルソナ名 */}
          <p className="text-white/60 text-sm mb-3">
            {persona.displayName}
          </p>

          {/* 詳細情報 */}
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-white/40">業種</span>
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/80">
                {persona.industry}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-white/40">課題</span>
              <span className="text-white/80">
                {persona.challenge}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-white/40">特徴</span>
              <span className="text-white/60">
                {persona.attitude}
              </span>
            </div>
          </div>
        </div>

        {/* 選択インジケーター */}
        <div className={`
          w-6 h-6 rounded-full border-2 flex items-center justify-center
          transition-all duration-300
          ${isSelected
            ? 'border-[var(--color-primary)] bg-[var(--color-primary)]'
            : 'border-white/30'
          }
        `}>
          {isSelected && (
            <svg
              className="w-4 h-4 text-white animate-scale-in"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={3}
                d="M5 13l4 4L19 7"
              />
            </svg>
          )}
        </div>
      </div>
    </button>
  );
}

