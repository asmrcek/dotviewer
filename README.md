# Info

Tahle branch zacina zdrojovym kodem cca z 06/2019. Oproti starsi branchi (cca 07/2018) obsahuje nove funkce:
- dvojklikem na model se nastavi stred otaceni kamery
- prehlednejsi zobrazeni limitboxu (respektuje model a kdyz je hrana za nim, neni videt)
- apod.
- plus ruzne opravy bugu

Kod je vsak misty trochy divokej, zkouseli jsme ruznou experimentalni funkcionalitu (zobrazovani CAD modelu apod.) a nasekal se technicky dluh, nektery veci jsou zbytecne prekomplikovany (napr. UI, taky synchronizace datovych struktur three.js <-> UI) a tak podobne.

Prinosna muze byt dokumentace v sekci `docs/`, kde je popsany runtime format mracen, jak pripadne zkompilovat konverzni Potree program ktery se interne pouziva v nasem konverznim programu (Dotconverter) a tak dale.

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

## Dotconverter a jeho aktualizace

Dotconverter je bootstrapovana Electron aplikace s konvertorem, ktery je schopen prevest mracno (TXT, PLY apod.) a vyprodukovat slozku s Dotviewerem, ktera mracno zobrazuje. Slozku lze nahrat na web.

Zdrojak k dispozici primo v `dotconverter/dotconverter_v100/resources/app` v souborech `index.html` a `renderer.js` - lze kdyztak upravovat.

> 💡 Timto zpusobem by se aplikace nemely delat. Spravne to melo byt tak, ze je normalne zdrojak ve forme JS projektu a z toho se vygeneruje Electron aplikace, ne ze je Electron aplikace s uvnitr ni se rovnou upravuji veci. Bylo to tenkrat site horkou jehlou.

### Aktualizace prilozeneho Dotvieweru v Dotconverteru

V `dotconverter/dotconverter_v100/resources/app/dotviewer_app_stubs` jsou slozky se zkompilovanym produkcnim dotviewerem (ve verzi se zapnutym EDL a vypnutym EDL). Konvertor vytvari mracna, ktera vyuzivaji dotviewer z techto slozek (resp. jen jeden z nich - bud ten s EDL nebo bez, podle toho co clovek zvoli v aplikaci).

Pokud chce clovek nahradit vyuzivany dotviewer v konvertoru novou verzi, je potreba udelat nasledujici kroky 👇

Pripravit verzi bez EDL:
- v souboru `app/src/ui/js/other/Settings/DisplayQualitySettings.ts`:
  - nastavit v `DisplayQualitySettingsUtils.QUALITY_PRESETS.[Enums.DisplayQualityPresets.HIGH_QUALITY]` vlastnost `shading` na `false` (radek 97)

Zkompilujeme pro produkcni verzi:

```sh
npm run deploy
```

Vezmeme obsah (tj. **vnitrek slozky**) `dist/dotviewer_standard` a zkopirujeme do `dotconverter/dotconverter_v100/resources/app/dotviewer_app_stubs/edl_off`.

Pak si pripravime verzi s EDL (temer stejny postup jako pro verzi bez EDL):
- v souboru `app/src/ui/js/other/Settings/DisplayQualitySettings.ts`:
  - nastavit v `DisplayQualitySettingsUtils.QUALITY_PRESETS.[Enums.DisplayQualityPresets.HIGH_QUALITY]` vlastnost `shading` na `true` (radek 93)

Zkompilujeme pro produkcni verzi:

```sh
npm run deploy
```

Vezmeme obsah `dist/dotviewer_standard` a zkopirujeme do `dotconverter/dotconverter_v100/resources/app/dotviewer_app_stubs/edl_on`.

> ❗ Tzv. addony (funkcionalita share linku a loga) ve skriptu dostupnem v `dotconverter/addons/addons_for_old_v6.js` nejsou s touto verzi aplikace kompatibilni – probehly zmeny v kodu a byla by potreba je ve skriptu adekvatne reflektovat.

Hotovo. Dotconverter nyni bude k vytvareni aplikaci s mracny pouzivat aktualizovanou verzi Dotvieweru.
