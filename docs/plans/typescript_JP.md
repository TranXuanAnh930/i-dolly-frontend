# 計画：TypeScript を段階的に導入する

[English](typescript.md) | 日本語

**状態：** フェーズ 1〜3 完了（未リリース）。フェーズ 4 は未着手。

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
- `npm run gen:api` がバックエンドのスキーマから `src/types/api.gen.ts` を書き出す（読み込み元は
  フェーズ 3 を参照）。CI と Vercel がバックエンドなしで動くよう、ファイルはコミットする。
  `src/types/api.ts` はコードが使う型（`Order`、`CartDetail` など）に名前を付ける。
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

**検出できないもの：** *フィールド*名の変更。フィールドを読むのはストアとコンポーネントで、この
フェーズでは検査対象外の JavaScript のままである。注文についてはフェーズ 2 で解消する。

**効いていることの確認方法：** `api.gen.ts` を手で編集し（ルート名やレスポンスモデルを変える）、
`npm run typecheck` を実行する。失敗しなければならない。ファイルは `git checkout` で戻す。

## フェーズ 2 — 注文を端から端まで（完了）

API から画面までの 1 本の経路：注文サービス → 注文・カート・カタログの各ストア →
`OrderDetailsPage`、`CheckoutPage`、`ConsoleOrdersPage`（`defineComponent` 付きの
`<script lang="ts">`）。Options API は維持する。

- `src/vue-globals.d.ts` が、アプリがすべてのコンポーネントに加えるもの（`$currentUser`、`$isStaff`、
  `$can`、`$bus`）に型を付ける。コンソールのページが使う `consoleCompany` ミックスインも TypeScript
  にした。
- カートとカタログのストアは当初の計画になかった。変換していないストアの型は役に立たない。カタログの
  商品は `never`、カートの行は `any` になり、どちらもすべての検査を黙って通るため、チェックアウトは
  型が付いているように見えて、価格は検査されていなかった。**ページより先にストアを変換すること。**
- 型チェックで実際のバグが見つかった。ログイン前から残っているゲストのカートの商品には行の ID が
  ないため、削除するとバックエンドに `undefined` という行の削除を要求していた。代わりにサーバーの
  カートを読み込むようにした。

**確認済み：** `api.gen.ts` に次の変更を加えると、いずれも `npm run typecheck` が失敗する：`line_total`
（この移行の理由となったバグ #44）、`company_total`、`pg_approval_url`、住所の `postal_code` の名前の
変更、商品の `price` を文字列に変更、`shipped` ステータスの名前の変更。

**この経路でまだ検査されないもの：** `ShippingAddressesService`、user ストア、toast ストアは
JavaScript のまま。住所の型はチェックアウト側で宣言しているので、フィールドは検査されるが、ルートは
検査されない。

## フェーズ 3 — 型を最新に保つ（完了）

こちらの CI はコミット済みの型に対してコードを検査するので、型がバックエンドと合わなくなっていても
通ってしまう。次の 3 つで型を最新に保つ。

- バックエンドが `openapi.json` をコミットし（`make openapi`）、アプリが生成する内容と異なれば CI が
  失敗する。API の変更がバックエンドの PR の差分に現れる。
- `gen:api` は、このリポジトリの隣にあるバックエンドのチェックアウトからそのファイルを読む。
- こちらの CI は、PR のマージ先と同じ名前のバックエンドのブランチと型を比べる
  （`scripts/check-api-types.sh`）。バックエンドのマージが無関係なフロントエンドの作業を止めないよう、
  異なっていても失敗ではなく警告にする。

バックエンドでは、すべてのルートにレスポンスモデルが付いたので `unknown` 型になるものはなくなり
（`CartService.add` は `CartRead` を返す）、レスポンスのすべてのフィールドが必須になった。これで
`--default-non-nullable=false` を安全に有効にできた。チェックアウトの `gateway` のように既定値のある
リクエストフィールドは省略でき、省略可能になったレスポンスフィールドはない。

**バックエンドの変更の後：** `npm run gen:api`、`npm run typecheck` を実行し、報告された箇所を直して、
型と一緒にコミットする。

**制限：** 警告は無視できてしまう。リリースの前に `scripts/check-api-types.sh main` を実行すること。

## フェーズ 4 — 残りすべて（未着手）

1. 残りのサービスを変換せずに `checkJs` を有効にする。strict なしで一度試したところエラーは 3 件で、
   1 件は実際のバグだった（`shippingAddresses.service.js` が、もう存在しないメソッドを呼んでいた。
   フェーズ 1 で修正済み）。
2. 残りのサービスを `route()` に変換し、続いて残りのストア（user、toast、companies、tickets、
   lotteryEntries、notifications、concerts）を変換する。`auth.service` と
   `analytics`/`notification` の utils はロジックが最も多く、最も注意が必要。
3. コンポーネントは、金額を扱うページ（カート、履歴、商品とチケットの購入、コンソールの売上）を先に、
   残りは触れる機会に変換する。ページより先に、そのページが読むストアを変換する（フェーズ 2 を参照）。すべてのファイルが TypeScript になったら `allowJs` を無効にする。

どの段階で止めてもアプリは動く。価値の大部分はフェーズ 2 と 3 にある。

## 予定していないこと

- レスポンスの実行時検証（zod など）。型はバックエンドが約束する内容を表し、その約束が守られている
  ことはバックエンド自身のテストが確認する。
- `<script setup>` への切り替えと、axios（0.19）のアップグレード。それぞれ別の変更とする。
