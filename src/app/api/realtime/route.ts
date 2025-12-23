import { NextResponse } from 'next/server';
import { generateRoleplaySystemPrompt } from '@/lib/prompts';
import { getScenarioById } from '@/data/scenarios';
import { getPersonaById } from '@/data/personas';

export const runtime = 'nodejs';

function extractOpenAIErrorMessage(details: unknown): string | null {
  if (!details) return null;
  if (typeof details === 'string') return details;
  if (typeof details !== 'object') return null;
  const record = details as Record<string, unknown>;
  const err = record.error;
  if (err && typeof err === 'object') {
    const errRecord = err as Record<string, unknown>;
    if (typeof errRecord.message === 'string' && errRecord.message.trim().length > 0) {
      return errRecord.message;
    }
  }
  if (typeof record.message === 'string' && record.message.trim().length > 0) {
    return record.message;
  }
  return null;
}

function isLikelyModelError(message: string | null, status: number): boolean {
  if (status === 404) return true;
  if (!message) return false;
  const m = message.toLowerCase();
  if (!m.includes('model')) return false;
  if (m.includes('does not exist')) return true;
  if (m.includes('not found')) return true;
  if (m.includes('no access')) return true;
  if (m.includes('access')) return true;
  if (m.includes('permission')) return true;
  return false;
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (!apiKey) {
    return NextResponse.json(
      {
        error: 'OpenAI APIキーが設定されていません（.env.local に OPENAI_API_KEY を設定してください）',
        hint:
          'Next.jsは起動時に環境変数を読み込みます。`.env.local` を編集した場合は開発サーバーを再起動してください。',
      },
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

    const envModel = process.env.OPENAI_REALTIME_MODEL?.trim();
    const modelCandidates = envModel
      ? [envModel]
      : [
          'gpt-realtime-2025-08-28',
          'gpt-4o-realtime-preview-2024-10-01',
          'gpt-4o-realtime-preview',
        ];
    const defaultVoice = process.env.OPENAI_REALTIME_VOICE || 'alloy';

    const selectedVoice =
      typeof voice === 'string' && voice.trim().length > 0 ? voice.trim() : defaultVoice;

    let lastError: { status: number; details: unknown } | null = null;

    for (let i = 0; i < modelCandidates.length; i++) {
      const model = modelCandidates[i];
      const basePayload = {
        model,
        voice: selectedVoice,
        instructions,
        // 将来ウェイクワード等にも使えるよう、入力音声の文字起こしは常時ON
        input_audio_transcription: {
          model: 'whisper-1',
        },
      } as const;

      // NOTE:
      // - 一部環境では `turn_detection: null` や `output_audio_transcription` が 400 になるケースがあるため
      //   まずは互換性の高いペイロードで作成し、必要ならクライアント側 `session.update` で補う。
      const response = await fetch('https://api.openai.com/v1/realtime/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'OpenAI-Beta': 'realtime=v1',
        },
        body: JSON.stringify(basePayload),
      });

      if (response.ok) {
        const session = await response.json();
        return NextResponse.json(session);
      }

      const raw = await response.text().catch(() => '');
      let details: unknown = null;
      if (raw) {
        try {
          details = JSON.parse(raw);
        } catch {
          details = raw;
        }
      }
      lastError = { status: response.status, details };

      // If a custom model was specified, don't silently fall back.
      if (envModel) break;

      const message = extractOpenAIErrorMessage(details);
      const shouldTryNext = isLikelyModelError(message, response.status);
      if (!shouldTryNext) break;
    }

    return NextResponse.json(
      {
        error: 'Realtimeセッションの作成に失敗しました',
        details: lastError?.details ?? null,
        status: lastError?.status ?? 500,
      },
      { status: lastError?.status ?? 500 },
    );
  } catch (error) {
    console.error('Error creating session:', error);
    return NextResponse.json(
      { error: 'Realtimeセッション作成中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

