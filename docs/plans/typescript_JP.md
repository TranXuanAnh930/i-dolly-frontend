# 計画：TypeScript を段階的に導入する

[English](typescript.md) | 日本語

**状態：** フェーズ 1〜3 と、フェーズ 4 のうちコンポーネント以外と金額を扱うページが完了（1.7.0 でリリース）。
93 個の `.vue` ファイルのうち 74 個はまだ JavaScript。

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

## フェーズ 4 — 残りすべて（コンポーネント 74 個が未着手）

**完了：コンポーネント以外のすべて。** サービス、ストア、ルーター、ミックスイン、プラグイン、i18n、
`utils/` はすべて strict な TypeScript になった。JavaScript のまま残すのはユニットテストだけ。

- サービスの呼び出しはすべて `route()` を通る。例外はログイン、登録、更新、ログアウトで、
  `auth.service.ts` がスキーマの型を使って自分で送る。
- `BaseService` の汎用メソッド `create`・`update`・`remove`・`getAllPublic`・`getByIdPublic`・
  `getStaffPage` は、URL を文字列から組み立てて `unknown` を返していた。エンティティごとに型の付いた
  メソッドを用意したので削除した。あわせて `entity`、`core/assert`（これらのメソッドの引数を実行時に
  検査していた）、依存パッケージ `util` も削除した。
- `route-meta.d.ts` がルートの `meta` に型を付けるので、`routes.ts` で権限やロールの名前を間違えると
  型チェックが失敗する。

**確認済み：** 変換の前後で記録した 84 件のサービス呼び出しは、同じリクエストを送る。`api.gen.ts` に次の
変更を加えると、いずれも `npm run typecheck` が失敗する：ルート名、パスパラメーター、`access_token`、
`/profile/me` の `permissions`、未読数の `count`、キャンペーンの `draw_at`、通知の種類の名前の変更、
コンサートのステータスの追加。

**完了：金額を扱うページ。** カート、商品詳細、履歴、チケット詳細、チケット購入、抽選応募、抽選結果と
その支払い、PayPal の 2 ページ、コンソールの売上と分析のページ、およびそれらがデータを表示する
コンポーネント（`ReleaseCard`、`DailySalesChart`、`LotteryFunnel`）。

- ページの表示を決めるステータスは、既定値付きの `===` の連鎖ではなく `Record<Status, ...>` で引く。
  バックエンドでステータスが増えると、黙って「確定」と表示するのではなく型エラーになる。
- 型チェックで 2 件のバグが見つかった。PayPal でのチケット購入は、チケットのステータスを、どのチケットも
  取らない `'pending'` と比べていた（正しくは `pending_payment`）。そのため購入者には「決済失敗」と表示され、
  PayPal に移動しなかった。また履歴は、期限切れのチケットを「確定」と表示していた。

**確認済み：** `api.gen.ts` に次の変更を加えると、いずれも `npm run typecheck` が失敗する：チケット・注文・
決済のステータスの追加、`pending_payment`、`price`、`resale_cap_quantity`、`pg_approval_url`、`line_total`、
売上の `source`、分析の `win_rate` の名前の変更。

**未着手：93 個の `.vue` ファイルのうち残りの 74 個** はまだ JavaScript なので、これらのページが型付きの
サービスに誤ったフィールドを渡しても検出されない。触れる機会に変換する。すべてのファイルが TypeScript に
なったら `allowJs` を無効にする。

## 予定していないこと

- レスポンスの実行時検証（zod など）。型はバックエンドが約束する内容を表し、その約束が守られている
  ことはバックエンド自身のテストが確認する。
- `<script setup>` への切り替えと、axios（0.19）のアップグレード。それぞれ別の変更とする。
