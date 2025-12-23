import { NextResponse } from 'next/server';
import { generateEvaluationPrompt } from '@/lib/prompts';
import { getScenarioById } from '@/data/scenarios';
import { getPersonaById } from '@/data/personas';
import { ConversationMessage, EvaluationResult } from '@/types';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  if (!apiKey) {
    return NextResponse.json(
      { error: 'OpenAI APIキーが設定されていません（.env.local に OPENAI_API_KEY を設定してください）' },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const { scenarioId, personaId, salesPersona, conversationLog } = body as {
      scenarioId: string;
      personaId: string;
      salesPersona?: string;
      conversationLog: ConversationMessage[];
    };

    // シナリオとペルソナを取得
    const scenario = getScenarioById(scenarioId);
    const persona = getPersonaById(personaId);

    if (!scenario || !persona) {
      return NextResponse.json(
        { error: 'Invalid scenario or persona' },
        { status: 400 }
      );
    }

    // 会話ログをテキスト形式に変換
    const logText = conversationLog
      .map((msg) => {
        const role = msg.role === 'user' ? 'セールス担当者' : '顧客（AI）';
        return `${role}: ${msg.content}`;
      })
      .join('\n');

    // 評価プロンプトを生成（辛口評価）
    const prompt = generateEvaluationPrompt(scenario, persona, logText, salesPersona);

    // OpenAI API を呼び出して評価を取得
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: 'あなたは営業トレーニングの専門家です。与えられた会話ログを評価し、JSONフォーマットで結果を返してください。',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        max_tokens: 1500,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('OpenAI API error:', errorData);
      return NextResponse.json(
        { error: 'Failed to get evaluation from OpenAI' },
        { status: 500 }
      );
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;

    if (!content) {
      return NextResponse.json(
        { error: 'No evaluation content returned' },
        { status: 500 }
      );
    }

    // JSONをパース
    let evaluation: EvaluationResult;
    try {
      // マークダウンのコードブロックを除去してパース
      const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) || 
                        content.match(/```\n?([\s\S]*?)\n?```/);
      const jsonString = jsonMatch ? jsonMatch[1] : content;
      evaluation = JSON.parse(jsonString.trim());
    } catch (parseError) {
      console.error('Failed to parse evaluation JSON:', parseError);
      console.error('Content:', content);
      
      // フォールバック: デフォルトの評価結果を返す
      evaluation = {
        totalScore: 70,
        breakdown: {
          hearing: { score: 18, comment: '評価を取得できませんでした' },
          proposal: { score: 17, comment: '評価を取得できませんでした' },
          objection: { score: 18, comment: '評価を取得できませんでした' },
          closing: { score: 17, comment: '評価を取得できませんでした' },
        },
        strengths: ['会話に参加できました'],
        improvements: ['より詳細なフィードバックを得るには、もう一度お試しください'],
        nextFocus: '練習を続けてスキルを向上させましょう',
      };
    }

    return NextResponse.json({ evaluation });
  } catch (error) {
    console.error('Error in evaluate API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

