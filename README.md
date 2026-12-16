# かんたんなせかい公式サイト

## 作品の追加

1. 作品画像を `works/` に追加します。対応形式は PNG、JPG、JPEG、WebP、AVIF、GIF です。
2. 画像のファイル名が代替テキストに使われます。見やすい名前を付けてください。画像の下に作品名は表示されません。
3. ローカルで確認する場合は `npm run build` を実行します。ギャラリーはファイル名順に生成されます。
4. `works/` の画像をリポジトリへ追加してデプロイすると、ギャラリーにも自動で反映されます。

## Cloudflare Workers Builds の初回設定

Cloudflare の `official-site` プロジェクトで **Settings > Build > Build command** を `npm run build` に設定してください。この設定はリポジトリ内では管理されないため、Cloudflare ダッシュボードで一度設定する必要があります。

`wrangler.jsonc` はサイトの静的ファイルをリポジトリのルートから配信し、Cloudflare Workers Builds のプレビューに必要な設定を定義します。
