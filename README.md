# Tierlist musique

Site : https://ndht30.github.io/tierlist-musique/

Les données sont dans la branche `donnees` :

- `musiques.json` : notre tierlist, les titres dans l'ordre pour chaque catégorie.
- `playlists.json` : une tierlist par playlist Deezer. Seuls les morceaux classés y sont ; les autres sont lus chez Deezer et vont dans « À classer ».

Chaque modification faite sur le site est enregistrée dans cette branche, et les autres appareils la reprennent en une dizaine de secondes. Il faut relier chaque appareil une fois : avec une clé GitHub (droit « Contents : Read and write » sur ce dépôt uniquement) pour le premier, puis par QR code pour les autres. Ne jamais écrire cette clé dans le dépôt.

`qrcode.js` : [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), licence MIT.
