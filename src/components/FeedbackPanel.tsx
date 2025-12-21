'use client';

import { EvaluationResult } from '@/types';

interface FeedbackPanelProps {
  evaluation: EvaluationResult;
}

const categoryLabels = {
  hearing: { name: 'ヒアリング力', color: 'hearing' },
  proposal: { name: '提案力', color: 'proposal' },
  objection: { name: '異議処理', color: 'objection' },
  closing: { name: 'クロージング', color: 'closing' },
};

export default function FeedbackPanel({ evaluation }: FeedbackPanelProps) {
  return (
    <div className="space-y-8">
      {/* 評価内訳 */}
      <div className="card animate-slide-up delay-200">
        <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
          <span>📈</span>
          評価の内訳
        </h3>
        
        <div className="space-y-4">
          {(Object.keys(categoryLabels) as Array<keyof typeof categoryLabels>).map((key, index) => {
            const item = evaluation.breakdown[key];
            const label = categoryLabels[key];
            const percentage = (item.score / 25) * 100;
            
            return (
              <div 
                key={key}
                className="animate-slide-up"
                style={{ animationDelay: `${300 + index * 100}ms` }}
              >
                <div className="flex justify-between items-center mb-2">
                  <span className="text-white/80">{label.name}</span>
                  <span className="font-mono text-white font-semibold">
                    {item.score}/25
                  </span>
                </div>
                <div className="progress-bar">
                  <div 
                    className={`progress-bar-fill ${label.color}`}
                    style={{ 
                      width: `${percentage}%`,
                      transition: 'width 1s var(--ease-smooth)',
                      transitionDelay: `${400 + index * 100}ms`,
                    }}
                  />
                </div>
                <p className="text-sm text-white/50 mt-1">
                  {item.comment}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 良かった点 */}
      <div className="card animate-slide-up delay-400">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span>✅</span>
          良かった点
        </h3>
        
        <ul className="space-y-3">
          {evaluation.strengths.map((strength, index) => (
            <li 
              key={index}
              className="flex items-start gap-3 text-white/80 animate-fade-in"
              style={{ animationDelay: `${500 + index * 100}ms` }}
            >
              <span className="text-green-400 mt-0.5">•</span>
              {strength}
            </li>
          ))}
        </ul>
      </div>

      {/* 改善点 */}
      <div className="card animate-slide-up delay-500">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <span>💡</span>
          改善点
        </h3>
        
        <ul className="space-y-3">
          {evaluation.improvements.map((improvement, index) => (
            <li 
              key={index}
              className="flex items-start gap-3 text-white/80 animate-fade-in"
              style={{ animationDelay: `${600 + index * 100}ms` }}
            >
              <span className="text-yellow-400 mt-0.5">•</span>
              {improvement}
            </li>
          ))}
        </ul>
      </div>

      {/* 次回の練習ポイント */}
      <div className="card bg-gradient-to-r from-[var(--color-primary)]/20 to-[var(--color-accent)]/20 border-[var(--color-primary)]/30 animate-slide-up delay-600">
        <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
          <span>🎯</span>
          次回の練習ポイント
        </h3>
        
        <p className="text-white/90">
          {evaluation.nextFocus}
        </p>
      </div>
    </div>
  );
}

