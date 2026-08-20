# Info

Tahle branch zacina zdrojovym kodem cca z 06/2019. Oproti starsi branchi (cca 07/2018) obsahuje nove funkce:
- dvojklikem na model se nastavi stred otaceni kamery
- prehlednejsi zobrazeni limitboxu (respektuje model a kdyz je hrana za nim, neni videt)
- apod.
- plus ruzne opravy bugu

> 💡 Vice info ohledne aplikace a implementace v sekci dokumentace (`docs/`), konkretne [docs/readme-docs.md](./docs/readme-docs.md).

Jinak projekt ma 2 casti:
- prohlizec (**Dotviewer**)
  - v korenu adresare, resp. zdrojak v `app/`
- konvertor mracen a generator vizualizaci (**Dotconverter**)
  - v `dotconverter/` (viz dale)

V `tools/dotconverter` je nedokoncena nova verze Dotconverteru:
- neni dodelano, neoveroval jsem ani zda jdou v dnesni dobe nainstalovat zavislosti
- nelze pouzit pro konverzi mracen a generovani vizualizaci

# Instalace, kompilace, spusteni

Pro instalaci spustit prikaz:

```sh
npm install --force
```

Pak pro kompilaci dev verze prikaz:

```sh
npm run build
```

Pro produkcni verzi:

```sh
npm run deploy
```

Otestovano na Windows 11 a Node.js `24.4.1`.

Pri vyvoji je aplikaci (vygenerovane HTML) potreba spoustet pres lokalni web server (napr. `http-server` z NPM), jinak prohlizec odmitne nacist mracna. Pro spusteni lokalniho web serveru lze vyuzit NPM skript v korenu projektu:

```sh
npm run start-dev-server
```

Pak navigovat do `build/` nebo `dist/` (podle toho, zda chceme pustit zkompilovanou dev nebo produkcni verzi) a otevrit `dotviewer.html`. 

U dev buildu se nacte testovaci mracno tahane z `examples/piskovna` (lze zmenit modifikaci promenne `POINT_CLOUD_PATH_DEFAULT_DEV` v `app/src/viewer/js/app/constants.ts`).

U production buildu se vzdy nacte mracno tahane z `pointcloud/` z adresare se zkompilovanou aplikaci (tj. z toho sameho adresare kde je `dotviewer.html`).

## Dotconverter 

Dotconverter je bootstrapovana Electron (desktop) aplikace s konvertorem, ktery je schopen prevest mracno (TXT, PLY apod.) a vyprodukovat slozku s Dotviewerem, ktera mracno zobrazuje. Slozku lze nahrat na web.

Dotconverter lze (na Windows) spustit pomoci EXE souboru, ktery se nachazi v `dotconverter/dotconverter.exe`.

Jednotlive verze Dotconverteru lze take stahnout z **Releases** sekce na Githubu (klikatelny link se nachazi v pravem postrannim panelu na hlavni strance repozitare):

![Github Releases v postrannim panelu](docs/images/github-releases-screenshot.png)

Zdrojak k dispozici primo v `dotconverter/resources/app` v souborech `index.html` a `renderer.js` - lze kdyztak upravovat.

❗ V **Releases** sekci je u jednotlivych releasu Dotconverteru videt, k jakemu commitu se vztahuji. Pozor na to, ze Dotconverter spousteny z `dotconverter/dotconverter.exe` nemusi nutne obsahovat zmeny z nejnovejsich commitu! Pokud chce mit clovek jistotu ze Dotconverter v `dotconverter/dotconverter.exe` obsahuje nejnovejsi zmeny, muze ho aktualizovat (viz nasledujici sekce [Aktualizace prilozeneho Dotvieweru v Dotconverteru](#aktualizace-prilozeneho-dotvieweru-v-dotconverteru)).

> 💡 V pripade aktualizace Dotconverteru je vhodne provest korektne novy release (commit s tagem, nahrat ZIP s aktualizovanym Dotconverterem do Release sekce a spojit s tagem). 
> 
> Pokud si na to clovek neveri, tak je alespon vhodne zmeny v gitu zpusobene aktualizaci Dotconverteru necommitovat – zkopirovat si klidne slozku s aktualizovanym Dotconverterem jinam, a git zmeny rollbackovat, tj. zahodit. Neni to z mnoha duvodu idealni, ale je to lepsi nez udelat v gitu neporadek.

### Aktualizace prilozeneho Dotvieweru v Dotconverteru

V `dotconverter/resources/app/dotviewer_app_stub` je slozka se zkompilovanym produkcnim dotviewerem. Konvertor vytvari mracna, ktera vyuziva dotviewer z teto slozky.

Pokud chce clovek nahradit vyuzivany dotviewer v konvertoru novou verzi, je potreba obsah slozky nahradit novym zkompilovanym produkcnim dotviewerem, viz nize 👇

Nejdrive clovek zkompiluje dotviewer pro produkci:

```sh
npm run deploy
```

Pak lze smazat **obsah** slozky `dotconverter/resources/app/dotviewer_app_stub` a zkopirovat do ni **obsah** slozky `dist/dotviewer_standard` (kde je prave zkompilovana produkcni verze Dotvieweru).

Alternativne lze vyuzit NPM skriptu, ktery zkopirovani provede automaticky (doporuceno):

```sh
npm run update-app-in-dotconverter
```

Hotovo. Dotconverter nyni bude k vytvareni aplikaci s mracny pouzivat aktualizovanou verzi Dotvieweru.
