import { BaseMeContext } from '@/types';

export const baseMeContext: BaseMeContext = {
  company: {
    name: '株式会社BaseMe',
    founded: '2021年5月',
    service: 'ダイレクトリクルーティングサービス',
  },
  product: {
    name: 'BaseMe',
    tagline: '学生の個性・価値観が分かる充実したプロフィール',
    features: [
      '価値観マッチング機能',
      '充実した学生プロフィール',
      'スカウト送信機能',
      '選考管理機能',
    ],
  },
  metrics: {
    registeredStudents: '15,000人以上',
    clientCompanies: '120社以上',
    acceptanceRate: '80%以上',
    targetStudents: '長期インターン・留学経験者などハイクラス層',
  },
  clients: ['トヨタ', 'サントリー', 'その他大手企業'],
  competitors: ['OfferBox', 'キミスカ', 'dodaキャンパス'],
  commonObjections: [
    {
      objection: '料金が高い',
      response: '内定承諾率80%を考慮するとROIが高い',
    },
    {
      objection: '学生数が少ない',
      response: '量より質、優秀層に特化',
    },
    {
      objection: '導入工数がかかる',
      response: 'サポート体制が充実',
    },
  ],
};

export const getSystemPromptContext = (): string => {
  return `
## BaseMeサービス情報

### 会社概要
- 会社名: ${baseMeContext.company.name}
- 設立: ${baseMeContext.company.founded}
- サービス: ${baseMeContext.company.service}

### プロダクト
- サービス名: ${baseMeContext.product.name}
- コンセプト: ${baseMeContext.product.tagline}
- 主な機能: ${baseMeContext.product.features.join('、')}

### 実績
- 登録学生数: ${baseMeContext.metrics.registeredStudents}
- 導入企業数: ${baseMeContext.metrics.clientCompanies}
- 内定承諾率: ${baseMeContext.metrics.acceptanceRate}
- ターゲット層: ${baseMeContext.metrics.targetStudents}

### 導入企業例
${baseMeContext.clients.join('、')}

### 競合サービス
${baseMeContext.competitors.join('、')}

### よくある異議と対応
${baseMeContext.commonObjections
  .map((o) => `- 「${o.objection}」→ ${o.response}`)
  .join('\n')}
`;
};

