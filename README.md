# Info

Tahle branch reprezentuje zdrojovy kod cca z 07/2018. Hlavni branch zacina novejsim kodem (cca 06/2019).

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

Otestovano na Windows 11 a node.js 24.4.1. 

Pri vyvoji je aplikaci (vygenerovane HTML) potreba spoustet pres lokalni web server (napr. http-server z NPM), jinak prohlizec odmitne nacist mracna. Pro spusteni lokalniho web serveru lze vyuzit NPM skript v korenu projektu:

```sh
npm run start-dev-server
```

Pak navigovat do `build/` nebo `dist/` (podle toho, zda chceme pustit zkompilovanou dev nebo produkcni verzi) a otevrit `dotviewer.html`. Nacte se testovaci mracno tahane z `examples/piskovna`.

Soubor `README-old.txt` obsahuje kdyztak nejake starsi instrukce.

## Dotconverter a jeho aktualizace

Dotconverter je bootstrapovana Electron aplikace s konvertorem, ktery je schopen prevest mracno (BIN, PLY apod.) a vyprodukovat slozku s Dotviewerem, ktera mracno zobrazuje. Slozku lze nahrat na web.

Zdrojak k dispozici primo v `dotconverter/dotconverter_v018/resources/app` v souborech `index.html` a `renderer.js` - lze kdyztak upravovat.

> 💡 Timto zpusobem by se aplikace nemely delat. Spravne to melo byt tak, ze je normalne zdrojak ve forme JS projektu a z toho se vygeneruje Electron aplikace, ne ze je Electron aplikace s uvnitr ni se rovnou upravuji veci. Bylo to tenkrat site horkou jehlou.

### Aktualizace prilozeneho dotvieweru v dotconverteru

V `dotconverter/dotconverter_v018/resources/app/dotviewer_app_stubs` jsou slozky se zkompilovanym produkcnim dotviewerem (ve verzi se zapnutym EDL a vypnutym EDL). Konvertor vytvari mracna, ktera vyuzivaji dotviewer z techto slozek (resp. jen jeden z nich - bud ten s EDL nebo bez, podle toho co clovek zvoli v aplikaci).

Pokud chce clovek nahradit vyuzivany dotviewer v konvertoru novou verzi, je potreba udelat nasledujici:
- v souboru `app/src/viewer/js/app/PointCloudGeneralSettings.js`:
  - v `pointCloudPath` nahradit `"../examples/piskovna/"` za `"pointcloud/"`

Pak si pripravime verzi s EDL:
- v souboru `app/src/ui/js/other/Settings/DisplayQualitySettings.ts`:
  - nastavit v `DisplayQualitySettingsUtils.QUALITY_PRESETS.[Enums.DisplayQualityPresets.HIGH_QUALITY]` vlastnost `shading` na `false` (radek 83)

Zkompilujeme pro produkcni verzi:

```sh
npm run deploy
```

Vezmeme obsah `dist/` a zkopirujeme do `dotconverter/dotconverter_v018/resources/app/dotviewer_app_stubs/edl_off`.

Pak si pripravime verzi s EDL:
- v souboru `app/src/ui/js/other/Settings/DisplayQualitySettings.ts`:
  - nastavit v `DisplayQualitySettingsUtils.QUALITY_PRESETS.[Enums.DisplayQualityPresets.HIGH_QUALITY]` vlastnost `shading` na `true` (radek 83)

Zkompilujeme pro produkcni verzi:

```sh
npm run deploy
```

Vezmeme obsah `dist/` a zkopirujeme do `dotconverter/dotconverter_v018/resources/app/dotviewer_app_stubs/edl_on`.

> 💡 Po dokonceni kompilaci pamatujeme na to, abychom v `PointCloudGeneralSettings.js` dali zase zpet puvodni hodnotu (`"../examples/piskovna/"`) a v `storeSettingsStoreTemplate.js` taky puvodni hodnotu (`Enums.DisplayQualityPresets.HIGH_QUALITY`).

V obou slozkach (`dotconverter/dotconverter_v018/resources/app/dotviewer_app_stubs/edl_off`, `dotconverter/dotconverter_v018/resources/app/dotviewer_app_stubs/edl_on`) otevreme soubor `dotviewer.html` a zascrollujeme dolu. Bude tam neco takovyhleho:

```html
<script type="text/javascript" src="js/vendor.343281f68524f83bc296.bundle.js"></script>
<script type="text/javascript" src="js/app.d0408d992e0ed9c25075.bundle.js"></script>
</body>
</html>
```

Mezi posledni `<script>` a `</body>` pridame nasledujici:

```html
<script type="text/javascript" >
  // You can copy sharelink into the variable (between the "") to hardcode it as an initial app state.
  config_override = "";

  // Example below - note that the link is between the "" and it all ends with ;
  // config_override = "https://g4d2.masterinter.net/NPU/Horsovsky_Tyn/Dotviewer/dotviewer.html?config=eyJjb25maWdUeXBlIjoiU0lNUExFX1NUQVRFX1NFVFVQX1YxIiwiY2FtZXJhUG9zaXRpb24iOlstMTYuOTI1NTQ1ODA4NjkyOTUyLDI0Ljc0MTk4MTc5ODg0MjE3LC01Mi40ODE1NTYwNDMzMDQ2MzZdLCJjYW1lcmFRdWF0ZXJuaW9uIjpbMC4wMTc0MDY3NDgxMTQxODM1MTYsMC45Nzg5NTc3MTEwMzA3ODczLDAuMDk0NzE2NzI3NjM0OTg4MTYsLTAuMTc5OTA5ODI5MTkxMDk5XSwiY2FtZXJhVGFyZ2V0IjpbLTAuMDEwODEwMDk3OTQ4Nzg1MDQsMTUuNDQ5MTY4NjI1ODc0NzgyLC04LjAxNjA3NDM4Njc1OTgxXSwiY2FtZXJhTmVhciI6MC4xLCJjYW1lcmFGYXIiOjEwMDAwMDAsImNhbWVyYUZvdiI6NzUsImxpbWl0Ym94UG9zaXRpb24iOlswLDIxLjMzMzQ5OTk5OTk5OTk5Nyw3LjEwNTQyNzM1NzYwMTAwMmUtMTVdLCJsaW1pdGJveFF1YXRlcm5pb24iOlswLDAsMCwxXSwibGltaXRib3hTY2FsZSI6WzExNS45MzEwMzYxMjA0NTczNiwxMTUuOTMxMDM2MTIwNDU3MzYsMTE1LjkzMTAzNjEyMDQ1NzM2XSwibGltaXRib3hBY3RpdmUiOmZhbHNlLCJsaW1pdGJveFZpc2libGUiOnRydWUsImRpc3BsYXlSZXNvbHV0aW9uQ29lZmYiOlsxLDFdLCJkaXNwbGF5TWluTm9kZVBpeGVsU2l6ZSI6NzAsImRpc3BsYXlNYXhWaXNpYmxlUG9pbnRzIjo2MDAwMDAwLCJkaXNwbGF5QmFja2dyb3VuZENvbG9yIjpbMC43MjE1Njg2Mjc0NTA5ODA0LDAuNzAxOTYwNzg0MzEzNzI1NCwwLjcwMTk2MDc4NDMxMzcyNTQsMV0sImRpc3BsYXlRdWFsaXR5Ijo3LCJjbGlwTW9kZSI6Ik9VVFNJREUiLCJlZGxOZWlnaGJvckNvdW50Ijo4LCJlZGxSYWRpdXMiOjMsImVkbFN0cmVuZ3RoIjoxLjcsIm1heFNpemUiOjUwLCJtaW5TaXplIjoxLCJvcGFjaXR5IjoxLCJwb2ludENvbG9yVHlwZSI6IkNPTVBPU0lURSIsInBvaW50U2hhcGUiOiJQQVJBQk9MT0lEIiwicG9pbnRTaXplIjoxLCJwb2ludFNpemVUeXBlIjoiQURBUFRJVkUiLCJzaW5nbGVQb2ludENvbG9yIjpbMSwxLDBdLCJ1c2VFREwiOnRydWUsInVzZUxvZ2FyaXRobWljRGVwdGhCdWZmZXIiOmZhbHNlLCJ1c2VTaW5nbGVQb2ludENvbG9yIjpmYWxzZX0%3D";
</script>

<script type="text/javascript" src="js/addons_for_old_v6.js" ></script>
```

Nyni zajistime, aby se v aplikaci prilozene k dotconverteru nacitaly tzv. addony (resp. soubor s addonama - funkcionalita share linku, logo apod.).

Vezmeme soubor `dotconverter/addons/addons_for_old_v6.js` a zkopirujeme do:
- `dotconverter/dotconverter_v018/resources/app/dotviewer_app_stubs/edl_off/js/`
- `dotconverter/dotconverter_v018/resources/app/dotviewer_app_stubs/edl_on/js/`

> 💡 Bylo by lepsi, aby addon byl primo v aplikaci, ale z ruznych duvodu se to realizuje takto dodatecne. Do budoucna by vsak bylo vhodne, aby se kod addonu presunul do aplikace.

Hotovo. Dotconverter nyni bude k vytvareni aplikaci s mracny pouzivat aktualizovanou verzi.
