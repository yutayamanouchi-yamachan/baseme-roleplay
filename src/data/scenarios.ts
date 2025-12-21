import { Scenario } from '@/types';

export const scenarios: Scenario[] = [
  {
    id: 'initial',
    name: '初回商談',
    description: 'BaseMeサービスの説明、顧客のヒアリング、課題の特定',
    icon: '📋',
    objectives: [
      '顧客の採用課題をヒアリングする',
      'BaseMeのサービス概要を説明する',
      '顧客のニーズに合わせた提案を行う',
      '次回のアクション（デモ・提案）を設定する',
    ],
  },
  {
    id: 'closing',
    name: 'クロージング',
    description: '提案内容の確認、異議処理、契約締結への誘導',
    icon: '🤝',
    objectives: [
      '提案内容を最終確認する',
      '価格や条件への異議に対応する',
      '導入スケジュールを提示する',
      '契約締結の合意を得る',
    ],
  },
];

export const getScenarioById = (id: string): Scenario | undefined => {
  return scenarios.find((s) => s.id === id);
};

