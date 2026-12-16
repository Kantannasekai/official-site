# かんたんなせかい公式サイト

## 作品の追加

1. 年ごとに掲載する場合は `works/2023/` や `works/2024/` などの年フォルダに画像を追加します。`works/` 直下の画像は「年度未設定」に表示されます。
2. 対応形式は PNG、JPG、JPEG、WebP、AVIF、GIF です。ファイル名の先頭に `01_`、`02_` のような番号を付けると、その順に並びます。番号は読み上げ用の説明から除かれます。
3. 年別ボタンは、その年の画像を追加すると自動で表示されます。年は新しい順、画像はファイル名順です。
4. ローカルで確認する場合は `npm run build` を実行します。GitHubに画像を追加して `main` に反映すると、公開サイトにも自動で反映されます。

## Cloudflare Workers Builds の初回設定

Cloudflare の `official-site` プロジェクトで **Settings > Build > Build command** を `npm run build` に設定してください。この設定はリポジトリ内では管理されないため、Cloudflare ダッシュボードで一度設定する必要があります。

`wrangler.jsonc` はサイトの静的ファイルをリポジトリのルートから配信し、Cloudflare Workers Builds のプレビューに必要な設定を定義します。
