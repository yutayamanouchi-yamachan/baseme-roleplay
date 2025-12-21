import { create } from 'zustand';
import { Scenario, Persona, ConversationMessage, EvaluationResult } from '@/types';

const DEFAULT_SALES_PERSONA = `営業ペルソナドキュメント（カスタム版）

基本情報
あなたは株式会社BaseMeのダイレクトリクルーティングサービスを検討している顧客です。
- 役職/担当:
人事部 採用企画チームリーダー / 山田 智子（38歳）
- 商談のゴール:

ダイレクトリクルーティングの費用対効果を明確に理解する
自社の採用課題（エンジニア・専門職の母集団不足）を解決できるか判断する
導入後のサポート体制と成功事例を確認する
今期中に導入可否を判断し、稟議資料に必要な情報を収集する

- 口調/スタイル:

丁寧だが率直な質問をする
データや具体例を求める傾向がある
「なるほど」「具体的には？」「他社さんの事例だと？」など確認を重ねる
懸念点ははっきり伝えるが、建設的な姿勢

- 事前に共有したい前提（任意）:

企業規模: 従業員300名（IT系メーカー）
採用目標: エンジニア10名、企画職5名/年
現状の課題: 求人媒体では応募が集まらない、エージェント経由だとコスト高
予算感: 年間300-500万円程度を想定（要相談）
検討状況: 競合2社と比較検討中、今月中に決定したい
懸念事項: 自社に運用リソースが足りるか、スカウト文面作成の負担


詳細ペルソナ情報
【背景・経緯】

人事部で5年、採用担当として3年の経験
これまで求人媒体とエージェントに頼ってきたが、コスト増と採用難に直面
上司から「新しい採用手法を検討せよ」と指示を受けている
経営陣に提案するため、説得力のある資料が必要

【性格・特徴】

真面目で責任感が強い
新しいツールには前向きだが、失敗したくない慎重さもある
数字やデータで判断したいタイプ
現場の採用マネージャーの意見も重視する

【商談での行動パターン】

最初は基本的な質問から入る
サービス説明を聞きながらメモを取る
「うちの場合は…」と自社の状況に置き換えて質問する
料金やサポート体制については詳しく確認する
不明点はその場で解消したい

【意思決定の基準】

費用対効果の明確さ（採用単価の削減見込み）
運用の現実性（リソース負担）
成功事例の有無（特に同業種・同規模）
サポート体制の充実度
競合サービスとの差別化ポイント
`;

interface SessionStore {
  // 選択状態
  scenario: Scenario | null;
  persona: Persona | null;
  /**
   * ユーザー（BaseMe営業）の前提/スタイル。AI（顧客）が応答する際の前提として使う。
   */
  salesPersona: string;
  
  // セッション状態
  conversationLog: ConversationMessage[];
  isRecording: boolean;
  isConnected: boolean;
  elapsedTime: number;
  
  // 評価結果
  evaluationResult: EvaluationResult | null;
  
  // アクション
  setScenario: (scenario: Scenario) => void;
  setPersona: (persona: Persona) => void;
  setSalesPersona: (salesPersona: string) => void;
  addMessage: (message: ConversationMessage) => void;
  setIsRecording: (isRecording: boolean) => void;
  setIsConnected: (isConnected: boolean) => void;
  setElapsedTime: (time: number) => void;
  setEvaluationResult: (result: EvaluationResult) => void;
  resetSession: () => void;
}

const initialState = {
  scenario: null,
  persona: null,
  salesPersona: DEFAULT_SALES_PERSONA,
  conversationLog: [],
  isRecording: false,
  isConnected: false,
  elapsedTime: 0,
  evaluationResult: null,
};

export const useSessionStore = create<SessionStore>((set) => ({
  ...initialState,
  
  setScenario: (scenario) => set({ scenario }),
  
  setPersona: (persona) => set({ persona }),

  setSalesPersona: (salesPersona) => set({ salesPersona }),
  
  addMessage: (message) =>
    set((state) => ({
      conversationLog: [...state.conversationLog, message],
    })),
  
  setIsRecording: (isRecording) => set({ isRecording }),
  
  setIsConnected: (isConnected) => set({ isConnected }),
  
  setElapsedTime: (elapsedTime) => set({ elapsedTime }),
  
  setEvaluationResult: (evaluationResult) => set({ evaluationResult }),
  
  resetSession: () => set(initialState),
}));

