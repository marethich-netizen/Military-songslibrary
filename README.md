# Groove Library

音楽は `music-parts` に25 MB以下のZIPとして分けてあります。アプリと公開用の処理がZIPを展開し、MP3を再生できる状態にします。

## Windows で使う

1. ダウンロードしたZIPがある場合は、右クリックして「すべて展開」します。
2. `GrooveLibrary.exe` または `start.bat` を開きます。Node.js は不要です。
3. ブラウザに曲一覧が表示されます。起動時に `music-parts` のZIPを展開します。

曲を直接追加する場合は `music` に MP3 を入れてください。直接追加した曲は起動中も一覧に反映されます。ZIPを追加・変更した場合はアプリを再起動してください。

展開したファイルは `music/_bundled` に生成されます。このフォルダは自動生成用です。追加したい曲は `music` に置いてください。ブラウザが開かない場合は http://127.0.0.1:8765/ を開いてください。

## GitHub Pages で公開する

1. `Groove-Library-Windows` の中身を、`.github` フォルダも含めてリポジトリの `main` にアップロードします。`music-parts` の5つのZIPはそのままアップロードしてください。
2. GitHub の Settings → Pages → Build and deployment で GitHub Actions を選びます。
3. Actions の「Publish music library」を実行します。以後 `main` に変更を追加すると再公開されます。
4. 公開サイトで「リンクをコピー」を押し、Etching Table の URL 欄に貼り付けます。

公開時はZIPを自動展開し、各MP3へのリンクを作成します。`music/_bundled` は生成物なのでアップロード不要です。ローカル専用のリンクは同じPCでのみ使えます。公開する権利のあるMP3を使用してください。

## ZIPを作り直す

追加の曲をまとめたい場合は、PowerShell で次のように実行します。出力先は入力フォルダの外にある空のフォルダを指定してください。

```powershell
.\scripts\pack-music.ps1 -InputDirectory 'C:\MusicSource' -OutputDirectory 'C:\MusicPacks'
```

作成されたZIPを `music-parts` に入れます。既存のZIPと名前が重なる場合は、空いている名前に変更してください。同じ曲を複数のZIPや `music` に入れると一覧に重複します。1曲だけで25 MBを超える場合は、曲の容量を小さくしてからまとめてください。
