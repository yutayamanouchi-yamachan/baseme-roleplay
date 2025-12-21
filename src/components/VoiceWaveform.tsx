'use client';

interface VoiceWaveformProps {
  isActive: boolean;
  className?: string;
}

// 波形バーの高さパターン（固定値）
const barHeights = [40, 70, 50, 90, 60, 80, 45, 75, 55];

export default function VoiceWaveform({ isActive, className = '' }: VoiceWaveformProps) {
  return (
    <div className={`flex items-center justify-center gap-1 h-12 ${className}`}>
      {barHeights.map((height, index) => (
        <div
          key={index}
          className={`
            w-1 rounded-full bg-gradient-to-t from-[var(--color-primary)] to-[var(--color-primary-light)]
            transition-all duration-300
            ${isActive ? 'waveform-bar' : ''}
          `}
          style={{
            height: isActive ? `${height}%` : '8px',
            animationDelay: `${index * 100}ms`,
          }}
        />
      ))}
    </div>
  );
}

