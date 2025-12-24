'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import VoiceWaveform from './VoiceWaveform';

interface VoiceInterfaceProps {
  isRecording: boolean;
  isSpeaking: boolean;
  onToggleRecording: () => void;
  subtitle: string;
  userSubtitle?: string;
  personaName: string;
  personaIcon: string;
  personaImage?: string;
  isMicSupported: boolean;
  micUnsupportedMessage?: string;
}

export default function VoiceInterface({
  isRecording,
  isSpeaking,
  onToggleRecording,
  subtitle,
  userSubtitle,
  personaName,
  personaIcon,
  personaImage,
  isMicSupported,
  micUnsupportedMessage,
}: VoiceInterfaceProps) {
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const micDisabled = !isMicSupported;

  // タイプライター効果
  useEffect(() => {
    if (subtitle !== displayedText) {
      setIsTyping(true);
      let currentIndex = 0;
      const interval = setInterval(() => {
        if (currentIndex <= subtitle.length) {
          setDisplayedText(subtitle.slice(0, currentIndex));
          currentIndex++;
        } else {
          clearInterval(interval);
          setIsTyping(false);
        }
      }, 30);
      return () => clearInterval(interval);
    }
  }, [subtitle, displayedText]);

  return (
    <div className="flex flex-col items-center gap-8">
      {/* アバター */}
      <div className="relative">
        <div
          className={`
            avatar text-9xl relative overflow-hidden flex items-center justify-center bg-white/10 rounded-full w-[450px] h-[450px]
            ${isSpeaking ? 'speaking ring-4 ring-[var(--color-primary)]' : ''}
          `}
        >
          {personaImage ? (
            <Image
              src={personaImage}
              alt={personaName}
              fill
              className="object-cover"
              priority
            />
          ) : (
            personaIcon
          )}
        </div>

        {/* 話し中インジケーター */}
        {isSpeaking && (
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-2 h-2 rounded-full bg-[var(--color-primary)] animate-bounce"
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
          </div>
        )}
      </div>

      {/* ペルソナ名 */}
      <p className="text-white/60 font-medium animate-fade-in">
        {personaName}
      </p>

      {/* 字幕 */}
      <div className="w-full space-y-3 animate-slide-up">
        {/* あなた（営業）側 */}
        {typeof userSubtitle === 'string' && userSubtitle.trim().length > 0 && (
          <div className="subtitle-container min-h-[72px] w-full">
            <p className="text-xs text-white/50 mb-1">あなた（BaseMe営業）</p>
            <p className="subtitle-text">{userSubtitle}</p>
          </div>
        )}

        {/* AI（顧客役）側 */}
        <div className="subtitle-container min-h-[160px] w-full">
          <p className="text-xs text-white/50 mb-1">AI（顧客役）</p>
          <p className="subtitle-text">
            {displayedText || '...'}
            {isTyping && (
              <span className="inline-block w-0.5 h-6 bg-white/80 ml-1 animate-pulse" />
            )}
          </p>
        </div>
      </div>

      {/* 波形 */}
      <VoiceWaveform isActive={isSpeaking || isRecording} />

      {/* マイクボタン */}
      <button
        onClick={onToggleRecording}
        disabled={micDisabled}
        className={`
          mic-button
          ${isRecording ? 'recording' : ''}
          ${micDisabled ? 'opacity-50 cursor-not-allowed' : ''}
        `}
      >
        <svg
          className="w-10 h-10 text-white"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          {isRecording ? (
            // 停止アイコン
            <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
          ) : (
            // マイクアイコン
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
            />
          )}
        </svg>
      </button>

      {/* 操作ヒント */}
      <p className="text-sm text-white/40">
        {micDisabled
          ? micUnsupportedMessage || 'マイクが利用できません'
          : isRecording
            ? 'タップして停止'
            : 'タップして話す'}
      </p>
    </div>
  );
}

