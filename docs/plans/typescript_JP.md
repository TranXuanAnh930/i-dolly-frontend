# 計画：TypeScript を段階的に導入する

[English](typescript.md) | 日本語

**状態：** フェーズ 1 完了（未リリース）。フェーズ 2・3 は未着手。

## 理由

フロントエンドとバックエンドは、API の形を慣習でしか合わせていません。ページが `item.line_total` を
読むのは、誰かが `api-spec.md` を読んだからです。バックエンドがフィールド名を変えたり追加したりしても、
こちら側はページが誤った数値を表示するまで気づきません（バックエンド `bugs.md` #44 がまさにそれで、
注文ページは読むべき `line_total` がなかったため `price × qty` を計算していました）。バックエンドは
すでに OpenAPI スキーマを公開しているので、最も安い本当の対策は、そこから TypeScript の型を生成し、
API と通信するコードから型を付けることです。

全面的な書き換えは目的ではありません。アプリは Options API のコンポーネント 93 個と JS モジュール
約 90 個からなり、一度に全部を変換すると差分が大きいわりにレビューの価値がありません。以下の各
フェーズは単独でリリースでき、その間ずっと JavaScript は TypeScript と並んで動き続けます。

## フェーズ 1 — ツール、API の型、サービス層（完了）

- `typescript`、`vue-tsc`、`@vue/tsconfig`、`@typescript-eslint/*`、`openapi-typescript` を追加。
- `tsconfig.json`：`strict`、`noUncheckedIndexedAccess`、`noImplicitOverride`。`allowJs` は有効、
  `checkJs` は無効なので、JavaScript は使えるがまだ検査はしない。
- `npm run typecheck`（`vue-tsc --noEmit`）を CI の lint と単体テストの間で実行。
- `npm run gen:api` がバックエンドの `/openapi.json`（または `API_SCHEMA=<ファイル>`）から
  `src/types/api.gen.ts` を書き出す。CI と Vercel がバックエンドなしで動くようにコミットしておき、
  スキーマを変えるバックエンドの変更と一緒に再生成する。`src/types/api.ts` はコードが使う型
  （`Order`、`OrderItem`、`CartDetail`、`Payment` など）と、任意のルートに使える
  `ResponseOf<path, method>` / `BodyOf<path, method>` に名前を付ける。
- `src/types/api.check.ts` は、型付きサービスが呼ぶルートがスキーマから消えるか、レスポンスモデルを
  失うと型チェックを失敗させる。
- `.ts` に変換したもの：`env`、`services/{http.init,base.service,util,apiError}`、注文・カート・
  決済・商品・分析の各サービス、`utils/` の純粋なヘルパー（tax、format、pagination、stock、labels、
  formData、audit、permissions、media、palette、idolPortrait、pageTitle）。
- 挙動の変更：意図したものはなし。`Http`（コンストラクターが axios インスタンスを返すクラス）は
  `createHttp()` に、各メソッドで繰り返していた try/catch は `BaseService.call()` に置き換えた。
  `ResponseWrapper` から、どこも読んでいなかった `success`、`statusMessage`、`message` を削除した。

**確認済み：** lint、型チェック、単体テスト 160 件、ビルド、モック e2e 96 件。型チェックは、サービスの
誤ったレスポンス型（`Order[]` の代わりに `Order`）と、`withTax` に文字列を渡すことで失敗することを
確認した。ESLint は `.ts` ファイル内の未使用変数で失敗する。

## フェーズ 2 — 残りのサービスとストア（未着手）

残りのサービス（events、members、account、auth、admin、support）を同じ方法で変換し、続いて Pinia
ストアを、生成された型で state に型を付けて変換する。`auth.service` と `analytics`/`notification` の
utils はロジックが最も多く、最も注意が必要。

## フェーズ 3 — コンポーネント（未着手）

コンポーネントを `defineComponent` 付きの `<script lang="ts">` に移す。金額と注文を表示するページ
（注文詳細、チェックアウト、カート、コンソールの注文と売上）から先に行う。Options API は維持し、
`<script setup>` には切り替えない。すべてのファイルが TypeScript になったら `allowJs` を無効にする。

## 予定していないこと

- レスポンスの実行時検証（zod など）。型はバックエンドが約束する内容を表し、その約束が守られている
  ことはバックエンド自身のテストが確認する。
- これに合わせた axios（0.19）のアップグレード。必要なら別の計画にする。
