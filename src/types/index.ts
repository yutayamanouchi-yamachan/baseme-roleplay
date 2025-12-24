// シナリオタイプ
export type ScenarioType = 'initial' | 'closing';

export interface Scenario {
  id: ScenarioType;
  name: string;
  description: string;
  icon: string;
  objectives: string[];
}

// ペルソナタイプ
export type PersonaType =
  | 'positive'
  | 'cautious'
  | 'busy'
  | 'insulting'
  | 'rude'
  | 'impatient';

export interface Persona {
  id: PersonaType;
  name: string;
  displayName: string;
  industry: string;
  companySize: string;
  challenge: string;
  attitude: string;
  speechStyle: string;
  icon: string;
  image?: string;
  systemPrompt: string;
}

// セッション状態
export interface SessionState {
  scenario: Scenario | null;
  persona: Persona | null;
  conversationLog: ConversationMessage[];
  isRecording: boolean;
  isConnected: boolean;
  elapsedTime: number;
}

// 会話メッセージ
export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

// 評価結果
export interface EvaluationResult {
  totalScore: number;
  breakdown: {
    hearing: EvaluationItem;
    proposal: EvaluationItem;
    objection: EvaluationItem;
    closing: EvaluationItem;
  };
  strengths: string[];
  improvements: string[];
  nextFocus: string;
}

export interface EvaluationItem {
  score: number;
  comment: string;
}

// BaseMeコンテキスト
export interface BaseMeContext {
  company: {
    name: string;
    founded: string;
    service: string;
  };
  product: {
    name: string;
    tagline: string;
    features: string[];
  };
  metrics: {
    registeredStudents: string;
    clientCompanies: string;
    acceptanceRate: string;
    targetStudents: string;
  };
  clients: string[];
  competitors: string[];
  commonObjections: Array<{
    objection: string;
    response: string;
  }>;
}

