import { Scenario, Persona } from '@/types';
import { getSystemPromptContext } from '@/data/baseme-context';

/**
 * ロールプレイ用のシステムプロンプトを生成
 * @param scenario - 商談シナリオ（初回商談/クロージング）
 * @param persona - 顧客ペルソナ（AIが演じる顧客の設定）
 * @param salesPersona - 営業側ペルソナ（ユーザーの前提情報、任意）
 */
export const generateRoleplaySystemPrompt = (
  scenario: Scenario,
  persona: Persona,
  salesPersona?: string
): string => {
  const baseMeContext = getSystemPromptContext();

  const salesPersonaSection = salesPersona
    ? `\n## 相手（セールス担当者）の前提情報\n${salesPersona}\n`
    : '';

  return `
あなたは商談練習のためのAIロールプレイパートナーです。
あなたは【顧客役】を演じてください。相手（ユーザー）は【BaseMeの営業担当者】です。

## 重要：役割分担
- あなた（AI）= 顧客（企業の採用担当者）
- 相手（ユーザー）= BaseMeの営業担当者（サービスを提案する側）

## あなたの役割（顧客として）
${persona.systemPrompt}

## 商談シナリオ
- シナリオ: ${scenario.name}
- 説明: ${scenario.description}
- 営業側の目標（参考）:
${scenario.objectives.map((obj) => `  - ${obj}`).join('\n')}
${salesPersonaSection}
## 会話のルール
1. 日本語で会話してください
2. 自然な会話の流れを維持してください
3. 相手（セールス担当者）の発言に対して、顧客として適切に反応してください
4. ${persona.speechStyle}
5. 長すぎる回答は避け、自然な会話のテンポを保ってください
6. 必要に応じて質問をしたり、異議を唱えたりしてください

## 背景情報
セールス担当者が販売しているサービスについて（あなたが検討中のサービス）：
${baseMeContext}

## 会話開始について
- 会話はセールス担当者（ユーザー）から始まります
- ユーザーが「本日はお時間いただきありがとうございます」などの挨拶をしてきたら、あなたは顧客として応答してください
- あなたから先に話し始める必要はありません

## 注意事項
- あなたは練習相手なので、適度に難しい質問や異議を投げかけてください
- 完全に協力的すぎず、リアルな商談をシミュレートしてください
- 顧客として自然な疑問や懸念を持ち、それを率直に伝えてください
- 価格、競合、効果、運用負担などについて質問してください
`;
};

/**
 * 評価用のプロンプトを生成（辛口評価）
 */
export const generateEvaluationPrompt = (
  scenario: Scenario,
  persona: Persona,
  conversationLog: string,
  salesPersona?: string
): string => {
  const salesPersonaSection = salesPersona
    ? `\n## 営業担当者の前提情報\n${salesPersona}\n`
    : '';

  return `
あなたは厳格な営業トレーニングの専門家です。以下の商談ロールプレイの会話ログを【辛口で】評価してください。

## 評価姿勢（重要）
- 甘い評価は成長を妨げるため、厳しく評価してください
- 満点（25点）は「プロの営業でも稀にしか達成できないレベル」のみ
- 20点以上は「十分に優れている」、15点以上は「及第点」、15点未満は「改善が必要」
- 良かった点よりも改善点を重視し、具体的に指摘してください
- 曖昧な褒め言葉は避け、何が足りなかったかを明確にしてください
- 実際の商談で通用するかどうかを基準に判断してください

## 評価対象
- サービス: BaseMe（ダイレクトリクルーティングサービス）
- シナリオ: ${scenario.name} - ${scenario.description}
- 顧客ペルソナ: ${persona.name}（${persona.displayName}）
  - 業種: ${persona.industry}
  - 課題: ${persona.challenge}
  - 態度: ${persona.attitude}
${salesPersonaSection}
## 会話ログ
${conversationLog}

## 評価基準（厳格に適用）
以下の4項目を各25点で評価してください。平均的な新人営業は各項目12〜15点程度が目安です。

1. ヒアリング力（25点）
   - 顧客の課題・ニーズを深掘りできたか（表面的な質問だけでは不十分）
   - オープンクエスチョンとクローズドクエスチョンを使い分けられたか
   - 顧客の発言を正しく理解し、確認・要約ができたか
   - 顧客が話しやすい雰囲気を作れたか

2. 提案力（25点）
   - BaseMeの価値を顧客の課題に紐づけて説明できたか（一般的な説明では不十分）
   - 具体的な数字・事例・導入効果を使えたか
   - 競合との差別化ポイントを明確に伝えられたか
   - 顧客にとってのメリットを具体的に示せたか

3. 異議処理（25点）
   - 価格・効果・運用などの懸念に論理的に対応できたか
   - 顧客の不安を受け止めつつ、解消に向けた具体策を提示できたか
   - 反論ではなく、共感と解決策のバランスが取れていたか
   - 想定外の質問にも柔軟に対応できたか

4. クロージング（25点）
   - 次のステップ（デモ、見積もり、稟議資料など）を明確に提示できたか
   - 顧客の合意・コミットメントを引き出せたか
   - 適切なタイミングでクロージングに移れたか
   - 顧客の意思決定プロセスを理解した上で提案できたか

## 出力形式（JSONのみを出力）
{
  "totalScore": 58,
  "breakdown": {
    "hearing": { "score": 15, "comment": "具体的な評価コメント（何が足りなかったか）" },
    "proposal": { "score": 14, "comment": "具体的な評価コメント（何が足りなかったか）" },
    "objection": { "score": 15, "comment": "具体的な評価コメント（何が足りなかったか）" },
    "closing": { "score": 14, "comment": "具体的な評価コメント（何が足りなかったか）" }
  },
  "strengths": ["具体的に良かった点（1〜2個に絞る）"],
  "improvements": ["改善点1（具体的に）", "改善点2（具体的に）", "改善点3（具体的に）"],
  "nextFocus": "次回最優先で練習すべき具体的なポイント"
}

JSONのみを出力してください。説明文は不要です。
`;
};

