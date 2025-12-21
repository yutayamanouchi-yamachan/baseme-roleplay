'use client';

import { ConversationMessage } from '@/types';

interface ConversationLogProps {
  messages: ConversationMessage[];
  isOpen: boolean;
  onClose: () => void;
}

export default function ConversationLog({ messages, isOpen, onClose }: ConversationLogProps) {
  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div 
        className="card max-w-2xl w-full max-h-[80vh] overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-semibold text-white flex items-center gap-2">
            <span>💬</span>
            会話ログ
          </h3>
          
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 transition-colors"
          >
            <svg className="w-5 h-5 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* メッセージリスト */}
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
          {messages.length === 0 ? (
            <p className="text-white/50 text-center py-8">
              会話ログがありません
            </p>
          ) : (
            messages.map((message, index) => (
              <div 
                key={index}
                className={`
                  flex gap-3
                  ${message.role === 'user' ? 'flex-row-reverse' : ''}
                `}
              >
                {/* アイコン */}
                <div className={`
                  w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0
                  ${message.role === 'user' 
                    ? 'bg-[var(--color-primary)]' 
                    : 'bg-white/20'
                  }
                `}>
                  {message.role === 'user' ? '👤' : '🤖'}
                </div>

                {/* メッセージ */}
                <div className={`
                  flex-1 p-3 rounded-xl max-w-[80%]
                  ${message.role === 'user' 
                    ? 'bg-[var(--color-primary)]/20 ml-auto' 
                    : 'bg-white/10'
                  }
                `}>
                  <p className="text-sm text-white/40 mb-1">
                    {message.role === 'user' ? 'あなた（BaseMe営業）' : 'AI（顧客役）'}
                  </p>
                  <p className="text-white/90">
                    {message.content}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

