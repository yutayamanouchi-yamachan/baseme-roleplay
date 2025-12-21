'use client';

import { useEffect, useState } from 'react';

interface ScoreCardProps {
  score: number;
  maxScore?: number;
}

export default function ScoreCard({ score, maxScore = 100 }: ScoreCardProps) {
  const [displayScore, setDisplayScore] = useState(0);
  const [isAnimating, setIsAnimating] = useState(true);

  // カウントアップアニメーション
  useEffect(() => {
    const duration = 1500;
    const startTime = Date.now();
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // イージング（ease-out）
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const currentScore = Math.round(score * easeOut);
      
      setDisplayScore(currentScore);
      
      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        setIsAnimating(false);
      }
    };
    
    requestAnimationFrame(animate);
  }, [score]);

  // スコアに応じた色
  const getScoreColor = () => {
    if (score >= 80) return 'from-green-400 to-emerald-500';
    if (score >= 60) return 'from-blue-400 to-indigo-500';
    if (score >= 40) return 'from-yellow-400 to-orange-500';
    return 'from-red-400 to-rose-500';
  };

  // スコアに応じたメッセージ
  const getScoreMessage = () => {
    if (score >= 80) return '素晴らしい！';
    if (score >= 60) return '良い調子です！';
    if (score >= 40) return 'もう少し頑張りましょう';
    return '練習を続けましょう';
  };

  return (
    <div className="score-card animate-scale-in">
      {/* スコア表示 */}
      <div className="relative mb-4">
        <div 
          className={`
            score-number
            bg-gradient-to-r ${getScoreColor()}
            bg-clip-text text-transparent
            ${isAnimating ? 'animate-count-up' : ''}
          `}
        >
          {displayScore}
        </div>
        <div className="text-white/40 text-lg">
          / {maxScore}点
        </div>
      </div>

      {/* メッセージ */}
      <p className={`
        text-xl font-semibold
        bg-gradient-to-r ${getScoreColor()}
        bg-clip-text text-transparent
        animate-fade-in delay-500
      `}>
        {getScoreMessage()}
      </p>

      {/* 装飾的な円 */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -z-10">
        <div 
          className={`
            w-48 h-48 rounded-full opacity-20 blur-xl
            bg-gradient-to-r ${getScoreColor()}
            animate-pulse
          `}
        />
      </div>
    </div>
  );
}

