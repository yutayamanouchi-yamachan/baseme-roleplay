# BaseMe 商談練習 AIロールプレイ

BaseMe社員（セールス担当者）が、AIが演じる顧客に対して商談練習を行うロールプレイアプリケーションです。新人セールスのオンボーディングや、商談スキルの向上を目的としています。

## 概要

### 背景
新人オンボーディング時に、先輩が付きっきりで練習相手になる負担が大きいという課題があります。本アプリはAIが顧客役を演じることで、いつでも何度でも商談練習ができる環境を提供します。

### 対象ユーザー
- BaseMe新人セールス担当者
- 中途入社のセールス経験者（オンボーディング期間短縮）

### 役割分担
| 役割 | 担当 | 説明 |
|------|------|------|
| **セールス担当者** | あなた（ユーザー） | BaseMe社員としてサービスを提案 |
| **顧客（採用担当者）** | AI（顧客ペルソナ） | 企業の人事担当者役を演じる |

### 学習目標
- 顧客の課題・ニーズをヒアリングするスキル
- BaseMeサービスの価値を伝える提案力
- 価格や競合に関する異議への対応力
- 次のステップを明確にするクロージング力

## 特徴

- 🎯 **2つのシナリオ**: 初回商談とクロージング商談を練習
- 👤 **3種類の顧客ペルソナ**: 積極的タイプ、慎重派タイプ、忙しいタイプ（AIが演じる）
- 🎙️ **音声対話**: あなたがBaseMe社員として話し、AIが顧客役として応答
- 📊 **詳細な評価**: ヒアリング力、提案力、異議処理、クロージングの4項目で100点満点評価
- ✨ **美しいUI**: yui540スタイルのCSSアニメーションで洗練されたデザイン
- 💾 **会話ログ**: セッション中の会話履歴を記録・表示

## 画面構成

### 1. ホーム画面（シナリオ選択）
練習したいシナリオ（初回商談 / クロージング）を選択します。

### 2. セットアップ画面（ペルソナ設定）

#### 顧客ペルソナ（AIが演じる）
AIが演じる顧客のタイプを選択します。選択したペルソナに応じてAIの態度・口調が変化します。

| ペルソナ | 業種 | 特徴 |
|----------|------|------|
| 😊 積極的タイプ（田中部長） | IT/SaaS | 前向き、質問多め、丁寧語 |
| 🤔 慎重派タイプ（鈴木課長） | メーカー | 懐疑的、数字を求める、比較検討中 |
| ⏱️ 忙しいタイプ（佐藤マネージャー） | 中小企業 | 時間がない、端的、結論を求める |

#### 営業ペルソナ（カスタム入力）
あなた（営業担当者）の前提情報をカスタム入力できます。AIが顧客として応答する際に、この情報を考慮します。デフォルトで詳細なサンプルが入っていますが、自由に編集可能です。

入力例：
- 役職/担当
- 商談のゴール
- 口調/スタイル
- 事前に共有したい前提（企業規模、採用目標、予算感など）

### 3. ロールプレイ画面（音声対話）
- **会話開始はあなたから**: まずは「本日はお時間いただきありがとうございます」などの挨拶から始めてください
- **あなた（セールス担当者）**: マイクボタンを押してBaseMeサービスを提案
- **AI（顧客）**: 選択したペルソナとして質問や異議を投げかける
- 経過時間の表示
- AI発言のテキスト表示（字幕）
- 音声波形のリアルタイム表示

### 4. 結果画面（評価・フィードバック）
あなたの商談スキルを以下の4項目で**辛口評価**します：
- **ヒアリング力**（25点）: 顧客の課題・ニーズを引き出せたか
- **提案力**（25点）: BaseMeの価値を適切に伝えられたか
- **異議処理**（25点）: 懸念・反論に的確に対応できたか
- **クロージング**（25点）: 次のステップを明確に提示できたか

**評価基準（辛口）:**
- 満点（25点）: プロの営業でも稀にしか達成できないレベル
- 20点以上: 十分に優れている
- 15点以上: 及第点
- 15点未満: 改善が必要
- 平均的な新人営業: 各項目12〜15点程度

加えて、具体的な改善点のフィードバックと次回練習ポイントの提案を表示します。

## 技術スタック

- **フレームワーク**: Next.js 16.1.0 (App Router)
- **言語**: TypeScript 5
- **UIライブラリ**: React 19.2.3
- **スタイリング**: Tailwind CSS 4
- **アニメーション**: CSS @keyframes + cubic-bezier (yui540スタイル)
- **状態管理**: Zustand 5.0.9
- **データベース**: Prisma 6.0.0 + SQLite
- **AI**: OpenAI GPT-4o / Realtime API
- **音声処理**: Web Audio API

## セットアップ

### 1. 依存関係のインストール

```bash
npm install
```

### 2. 環境変数の設定

プロジェクトルートに `.env.local` を作成して、以下の環境変数を設定してください:

```env
# OpenAI APIキー（必須）
OPENAI_API_KEY=sk-your-api-key-here

# データベースURL（必須）
DATABASE_URL="file:./dev.db"

# OpenAI Realtime API設定（任意）
# 未指定の場合はデフォルト値を使用
OPENAI_REALTIME_MODEL="gpt-realtime-2025-08-28"
OPENAI_REALTIME_VOICE="alloy"
```

**環境変数の説明:**
- `OPENAI_API_KEY`: OpenAI APIの認証キー（[OpenAI Platform](https://platform.openai.com/api-keys)で取得）
- `DATABASE_URL`: Prismaで使用するSQLiteデータベースのパス
- `OPENAI_REALTIME_MODEL`: Realtime APIで使用するモデル（デフォルト: `gpt-realtime-2025-08-28`）
- `OPENAI_REALTIME_VOICE`: 音声の種類（`alloy`, `echo`, `fable`, `onyx`, `nova`, `shimmer` から選択、デフォルト: `alloy`）

### 3. データベースの初期化

Prismaを使用してデータベースを初期化します:

```bash
npx prisma generate
npx prisma db push
```

これにより、`prisma/schema.prisma` に定義されたスキーマがデータベースに適用されます。

### 4. 開発サーバーの起動

```bash
npm run dev
```

ブラウザで http://localhost:3000 にアクセスします。

#### 補足: 音声対話（Realtime API）について

- 音声対話は **WebRTCでOpenAI Realtime APIへ直接接続**します（WebSocketブリッジ不要）
- マイク入力のため、**HTTPS** または **`http://localhost`** でアクセスしてください
- ブラウザのマイク権限を許可してください（初回アクセス時にブラウザから許可を求められます）
- 推奨ブラウザ: Chrome、Edge、Firefox（最新版）

## 使用方法

1. **シナリオ選択**: ホーム画面で「初回商談」または「クロージング」を選択
2. **ペルソナ設定**: セットアップ画面で：
   - AIが演じる顧客のタイプを選択
   - 必要に応じて「営業ペルソナ（カスタム）」を編集（あなたの前提情報）
3. **ロールプレイ開始**: 「練習を開始する」ボタンをクリック
4. **会話開始**: **あなたから挨拶して会話を始めてください**（例：「本日はお時間いただきありがとうございます」）
5. **音声対話**: マイクボタンを押しながら、あなたがBaseMe社員としてサービスを提案すると、AIが顧客役として質問や異議を投げかけます
6. **セッション終了**: 「終了」ボタンをクリックすると、会話ログが辛口評価されます
7. **結果確認**: あなたの商談スキルのスコアと具体的な改善点を確認します

### 練習のポイント

- **ヒアリング**: 顧客の課題を引き出す質問をする
- **提案**: BaseMeの強み（内定承諾率80%、ハイクラス学生15,000人登録など）を伝える
- **異議処理**: 「料金が高い」「学生数が少ない」などの異議に対応する
- **クロージング**: 次回のデモ設定や導入スケジュールを提案する

## プロジェクト構成

```
baseme-roleplay/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── page.tsx                 # ホーム画面（シナリオ選択）
│   │   ├── setup/
│   │   │   └── page.tsx             # 顧客ペルソナ設定画面
│   │   ├── roleplay/
│   │   │   └── page.tsx             # ロールプレイ画面（音声対話）
│   │   ├── result/
│   │   │   └── page.tsx             # 結果画面（評価・フィードバック）
│   │   ├── api/
│   │   │   ├── realtime/
│   │   │   │   └── route.ts         # Realtime APIセッション作成
│   │   │   └── evaluate/
│   │   │       └── route.ts         # 評価生成API
│   │   ├── layout.tsx               # ルートレイアウト
│   │   └── globals.css              # グローバルスタイル
│   │
│   ├── components/                   # Reactコンポーネント
│   │   ├── ScenarioCard.tsx        # シナリオ選択カード
│   │   ├── PersonaSelector.tsx     # 顧客ペルソナ選択UI
│   │   ├── VoiceInterface.tsx      # 音声入出力UI
│   │   ├── VoiceWaveform.tsx       # 音声波形表示
│   │   ├── ScoreCard.tsx           # スコア表示
│   │   ├── FeedbackPanel.tsx       # フィードバック表示
│   │   ├── ConversationLog.tsx    # 会話ログ表示
│   │   └── ui/                     # UIコンポーネント
│   │
│   ├── lib/                          # ユーティリティ関数
│   │   ├── openai-realtime.ts       # Realtime API クライアント
│   │   ├── audio-utils.ts           # 音声処理ユーティリティ
│   │   ├── prompts.ts               # システムプロンプト定義
│   │   ├── store.ts                 # Zustand状態管理
│   │   └── prisma.ts               # Prismaクライアント
│   │
│   ├── data/                         # 静的データ
│   │   ├── scenarios.ts            # シナリオ定義
│   │   ├── personas.ts             # 顧客ペルソナ定義
│   │   └── baseme-context.ts       # BaseMeサービスコンテキスト
│   │
│   ├── hooks/                        # カスタムフック
│   │   ├── useRealtimeSession.ts    # Realtime APIセッション管理
│   │   └── useAudioRecorder.ts     # 音声録音フック
│   │
│   ├── styles/                       # カスタムCSS
│   │   └── animations.css           # アニメーション定義
│   │
│   └── types/                        # TypeScript型定義
│       └── index.ts                 # 共通型定義
│
├── prisma/
│   └── schema.prisma                # Prismaスキーマ定義
│
├── public/                           # 静的ファイル
│   └── worklets/
│       └── pcm-recorder-processor.js # Audio Worklet処理
│
├── package.json
├── next.config.ts
├── tsconfig.json
└── README.md
```

## APIエンドポイント

### POST `/api/realtime`

Realtime APIセッションを作成します。

**リクエスト:**
```json
{
  "scenarioId": "initial",
  "personaId": "positive",
  "salesPersona": "...",
  "voice": "alloy"
}
```

**レスポンス:**
```json
{
  "id": "session-id",
  "model": "gpt-realtime-2025-08-28",
  "voice": "alloy",
  "instructions": "..."
}
```

### POST `/api/evaluate`

会話ログを評価してスコアとフィードバックを生成します。

**リクエスト:**
```json
{
  "scenarioId": "initial",
  "personaId": "positive",
  "salesPersona": "...",
  "conversationLog": [
    {
      "role": "assistant",
      "content": "本日はお時間いただきありがとうございます...",
      "timestamp": "2024-01-01T00:00:00.000Z"
    },
    {
      "role": "user",
      "content": "よろしくお願いします。御社の採用課題についてお聞かせください...",
      "timestamp": "2024-01-01T00:00:01.000Z"
    }
  ]
}
```

**レスポンス:**
```json
{
  "evaluation": {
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
}
```

## データベーススキーマ

Prismaを使用して以下のモデルを定義しています:

- **Session**: ロールプレイセッション情報
- **ConversationMessage**: 会話メッセージの履歴
- **Evaluation**: 評価結果

詳細は `prisma/schema.prisma` を参照してください。

## アニメーションシステム

yui540さんのCSSアニメーション技術を採用しています:

- **オーバーシュート効果**: `cubic-bezier(0.09, 2.25, 0.48, 0.74)`
- **スムーズ加速**: `cubic-bezier(0.8, 0, 0.2, 1)`
- **ボヨンボヨン（スクォッシュ＆ストレッチ）**: 複数のキーフレームでX/Yを独立して変化

アニメーション定義は `src/styles/animations.css` にあります。

## トラブルシューティング

### マイクが使えない

- **HTTPSまたはlocalhostでアクセス**: マイクAPIはセキュアコンテキスト（HTTPSまたはlocalhost）でのみ動作します
- **ブラウザの権限を確認**: ブラウザの設定でマイクへのアクセスが許可されているか確認してください
- **ブラウザの互換性**: Chrome、Edge、Firefoxの最新版を推奨します

### OpenAI APIエラー

- **APIキーの確認**: `.env.local` に `OPENAI_API_KEY` が正しく設定されているか確認してください
- **APIキーの権限**: Realtime APIとGPT-4oへのアクセス権限があるか確認してください
- **レート制限**: APIのレート制限に達していないか確認してください

### データベースエラー

- **Prismaの初期化**: `npx prisma generate` と `npx prisma db push` を実行してください
- **DATABASE_URLの確認**: `.env.local` の `DATABASE_URL` が正しく設定されているか確認してください
- **ファイル権限**: SQLiteデータベースファイルへの書き込み権限があるか確認してください

### 音声が聞こえない

- **スピーカーの確認**: デバイスの音量設定を確認してください
- **ブラウザのタブ**: 他のタブで音声が再生されていないか確認してください
- **接続状態**: ロールプレイ画面の接続ステータスが「接続済み」になっているか確認してください

### 評価が取得できない

- **会話ログの確認**: 会話ログが正しく記録されているか確認してください
- **APIレスポンス**: ブラウザの開発者ツールでAPIレスポンスを確認してください
- **エラーメッセージ**: エラーメッセージに従って対応してください

## 開発コマンド

```bash
# 開発サーバー起動
npm run dev

# 本番ビルド
npm run build

# 本番サーバー起動
npm start

# リント
npm run lint

# Prismaクライアント生成
npx prisma generate

# データベースマイグレーション
npx prisma db push

# Prisma Studio（データベースGUI）
npx prisma studio
```

## ライセンス

MIT

## 参考資料

- [yui540 (@yui540)](https://twitter.com/yui540) - CSSアニメーション技術
- [OpenAI Realtime API](https://platform.openai.com/docs/guides/realtime) - リアルタイム音声対話API
- [Next.js](https://nextjs.org/) - Reactフレームワーク
- [Prisma](https://www.prisma.io/) - 次世代ORM
- [Zustand](https://github.com/pmndrs/zustand) - 軽量状態管理ライブラリ
- [Tailwind CSS](https://tailwindcss.com/) - ユーティリティファーストCSSフレームワーク

