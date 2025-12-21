import { NextResponse } from 'next/server';
import { generateRoleplaySystemPrompt } from '@/lib/prompts';
import { getScenarioById } from '@/data/scenarios';
import { getPersonaById } from '@/data/personas';

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: 'OpenAI APIキーが設定されていません（.env.local に OPENAI_API_KEY を設定してください）' },
      { status: 500 }
    );
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch (parseError) {
      // 空ボディも許容しない（シナリオ/ペルソナ必須）
      body = null;
    }

    const scenarioId = (body as any)?.scenarioId ?? (body as any)?.scenario;
    const personaId = (body as any)?.personaId ?? (body as any)?.persona;
    const salesPersona = (body as any)?.salesPersona;
    const voice = (body as any)?.voice;

    if (typeof scenarioId !== 'string' || typeof personaId !== 'string') {
      return NextResponse.json(
        { error: 'scenarioId と personaId が必要です' },
        { status: 400 }
      );
    }

    const scenario = getScenarioById(scenarioId);
    const persona = getPersonaById(personaId);

    if (!scenario || !persona) {
      return NextResponse.json(
        { error: 'scenarioId または personaId が不正です' },
        { status: 400 }
      );
    }

    const instructions = generateRoleplaySystemPrompt(scenario, persona, salesPersona);

    const model = process.env.OPENAI_REALTIME_MODEL || 'gpt-realtime-2025-08-28';
    const defaultVoice = process.env.OPENAI_REALTIME_VOICE || 'alloy';

    const selectedVoice =
      typeof voice === 'string' && voice.trim().length > 0 ? voice.trim() : defaultVoice;

    const response = await fetch('https://api.openai.com/v1/realtime/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'OpenAI-Beta': 'realtime=v1',
      },
      body: JSON.stringify({
        model,
        voice: selectedVoice,
        instructions,
        // ユーザー操作（タップして話す）に寄せるため、初期状態は自動応答しない
        turn_detection: null,
        // 将来ウェイクワード等にも使えるよう、入力音声の文字起こしは常時ON
        input_audio_transcription: {
          model: 'whisper-1',
        },
      }),
    });

    if (!response.ok) {
      const details = await response.json().catch(() => null);
      return NextResponse.json(
        {
          error: 'Realtimeセッションの作成に失敗しました',
          details,
          status: response.status,
        },
        { status: response.status }
      );
    }

    const session = await response.json();
    return NextResponse.json(session);
  } catch (error) {
    console.error('Error creating session:', error);
    return NextResponse.json(
      { error: 'Realtimeセッション作成中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

