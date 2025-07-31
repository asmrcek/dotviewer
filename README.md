Ke zdrojáku jsem se dostal po mnoha letech, pokusil jsem se alespoň aktualizovat závislosti a podobně, aby šlo projekt zkompilovat. 

Projekt má 2 části:
- prohlížeč (./)
- nedokončený konvertor (tools/dotconverter)
  - není doděláno, neověřoval jsem ani zda jdou naisntalovat závislosti
  - rozdělená nová verze, která se ale nedodělala (převádí to mračna na runtime formát, ale neni to schopný vyprodukovat složku s aplikací a mračnem k uploadu na server)
- starší funkční konvertor (tools/dotconverter-starsi-funkcni)
  - viz readme ve složce 

Pro instalaci spusit příkaz "npm install --force". Pak pro kompilaci příkaz "npm run build", "npm run deploy" pro production verzi.

Otestováno na Windows 11 a node.js 24.4.1. Při vývoji je aplikaci (vygenerované HTML) potřeba spouštět přes lokální web server (např. http-server z NPM), jinak prohlížeč odmítne načíst mračna. 

Pozor - adresář s mračnem musí být přístupný z toho lokálního webového serveru (asi nejjednodušší je prostě ten server lokální server spustit z rootu projektu a pak se proklikat k vygenerovanýmu HTML souboru v build/ nebo dist/, aby člověk spustil aplikaci).

Kód je z roku 2018, je konci byl vývoj dost překotnej, zkoušeli jsme různou experimentální funkcionalitu (zobrazování CAD modelu apod.), takže se nasekalo dost technickýho dluhu a některý věci jsou zbytečně překomplikovaný. Bohužel jsem se k projektu už pak nikdy pořádně nevrátil. 

Přínosná může být dokumentace, kde je popsanej runtime formát mračen, jak zkompilovat konverzní Potree program (překvapivě velmi nepříjemná věc) a tak podobně.

Soubor README-old.txt obsahuje kdyžtak nějaké starší instrukce, které popisují další věci ohledně načítání mračen.