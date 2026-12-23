# 計画：TypeScript を段階的に導入する

[English](typescript.md) | 日本語

**状態：** フェーズ 1 完了（未リリース）。フェーズ 2〜4 は未着手。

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
- `API_SCHEMA=<ファイルまたは URL> npm run gen:api` が `src/types/api.gen.ts` を書き出す。読み込み元に
  既定値はないので、ポート 8000 で動く別のアプリを誤って読むことはない。CI と Vercel がバックエンド
  なしで動くよう、ファイルはコミットする。`src/types/api.ts` はコードが使う型（`Order`、`CartDetail`
  など）に名前を付ける。
- `BaseService.route(method, path, options)`：path は生成されたスキーマのキーで、レスポンスの型と、
  呼び出しに必要なパスパラメーター・クエリ・ボディを決める。`gen:api` の後、ルート名の変更や
  レスポンスモデルの変更は、それを呼ぶサービスで型チェックを失敗させる。
- `.ts` に変換したもの：`env`、`services/{http.init,base.service,util,apiError}`、注文・カート・
  決済・商品・分析の各サービス、`utils/` の純粋なヘルパー（tax、format、pagination、stock、labels、
  formData、audit、permissions、media、palette、idolPortrait、pageTitle）。
- ESLint は `.ts` ファイルと `<script lang="ts">` を読める。
- `Http`（コンストラクターが axios インスタンスを返すクラス）は `createHttp()` に、各メソッドで
  繰り返していた try/catch は `BaseService.call()` に置き換えた。どこからも使われていなかったため
  削除したもの：`ResponseWrapper` の `success`・`statusMessage`・`message`、`clearData`、
  `BaseService` の `querystring`・`getListPublic`・`getById`、依存パッケージ `qs`。

**まだ検出できないもの：** *フィールド*名の変更。`line_total` を読むのはコンポーネントで、
コンポーネントはまだ検査対象外の JavaScript なので、名前を変えても型チェックは通る。注文については
フェーズ 2 で解消する。

**効いていることの確認方法：** `api.gen.ts` を手で編集し（ルート名やレスポンスモデルを変える）、
`npm run typecheck` を実行する。失敗しなければならない。ファイルは `git checkout` で戻す。

## フェーズ 2 — 注文を端から端まで（未着手）

範囲を広げる前に、API から画面までの 1 本の経路を通す：注文サービス（完了）→ 注文ストア →
`OrderDetailsPage`、`CheckoutPage`、`ConsoleOrdersPage` を `defineComponent` 付きの
`<script lang="ts">` にする。Options API は維持する。

**完了条件：** `api.gen.ts` の `line_total` の名前を変えると `npm run typecheck` が失敗すること。これは
この移行の理由となったバグ（#44）であり、残り 90 個のコンポーネントに取りかかる前に、1 個の変換に
かかる手間もわかる。

## フェーズ 3 — 型を最新に保つ（未着手、主にバックエンドの作業）

こちらの CI はコミット済みの型に対してコードを検査するだけで、バックエンドとは比べないため、型が
古くても通ってしまう。

- バックエンドが `openapi.json` をコミットし、アプリが生成する内容と異なれば CI を失敗させる。API の
  変更がバックエンドの PR の差分に現れるようになる。
- `gen:api` はそのファイルを読む。スキーマを変える PR には、対応するフロントエンドの PR を用意する。
- `response_model` のないルートは `unknown` 型になる（`POST /cart/add_cart`）。モデルを付ける。
- バックエンドのレスポンスモデルに `json_schema_serialization_defaults_required=True` を設定し、その後
  `gen:api` に `--default-non-nullable=false` を付ける。それまでは、既定値のあるリクエストフィールド
  （チェックアウトの `gateway`）も明示的に渡す必要がある。フラグだけを付けると、バックエンドが常に
  返すレスポンスフィールド約 25 個まで省略可能になってしまう。

フェーズ 2 の前でも並行でも進められ、互いに依存しない。

## フェーズ 4 — 残りすべて（未着手）

1. 残りのサービスを変換せずに `checkJs` を有効にする。strict なしで一度試したところエラーは 3 件で、
   1 件は実際のバグだった（`shippingAddresses.service.js` が、もう存在しないメソッドを呼んでいた。
   フェーズ 1 で修正済み）。
2. 残りのサービスを `route()` に変換し、続いてストアを変換する。`auth.service` と
   `analytics`/`notification` の utils はロジックが最も多く、最も注意が必要。
3. コンポーネントは、金額を扱うページ（カート、商品とチケットの購入、コンソールの売上）を先に、
   残りは触れる機会に変換する。すべてのファイルが TypeScript になったら `allowJs` を無効にする。

どの段階で止めてもアプリは動く。価値の大部分はフェーズ 2 と 3 にある。

## 予定していないこと

- レスポンスの実行時検証（zod など）。型はバックエンドが約束する内容を表し、その約束が守られている
  ことはバックエンド自身のテストが確認する。
- `<script setup>` への切り替えと、axios（0.19）のアップグレード。それぞれ別の変更とする。
