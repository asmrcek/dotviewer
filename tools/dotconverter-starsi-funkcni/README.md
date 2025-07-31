Bootstrapovaná Electron aplikace s konvertorem, který je schopen převést mračno (BIN, PLY apod.) a vyprodukovat složku s Dotviewerem, která mračno zobrazuje. Složku lze nahrát na web.

Zdroják k dispozici přímo v resources/app v souborech index.html a renderer.js - lze upravovat.

> Tímto způsobem by se aplikace neměly dělat. Správně to mělo být tak, že je normálně zdroják ve formě JS projektu a z toho se vygeneruje Electron aplikace, ne že je Electron aplikace s uvnitř ní se rovnou upravují věci. Bylo to holt tenkrát šité horkou jehlou.

V resources/app/dotviewer_app_stubs jsou složky se zkompilovaným produkčním dotviewerem (ve verzi se zapnutým EDL a vypnutým EDL). Konvertor vytváří mračna, která využívají dotviewer z těchto složek (resp. jen jeden z nich - buď ten s EDL nebo bez, podle toho co člověk zvolí v aplikaci).

Pokud chce člověk nahradit využívaný dotviewer novými verzemi, mělo by mám pocit fungovat prostě to, že se zkompiluje dotviewer pro produkci a obsah dist/dotviewer_standard se zkopíruje do odpovídající složky (edl_on/ nebo edl_off/).

> Je tedy potřeba zkompilovat dotviewer 2x - jednou bez EDL a jednou s EDL. Mělo by to jít někde ve zdrojáku nastavit.

Pak je potřeba ještě zkopírovat do těch složek "addony", viz resources/app/addons/readme.txt, ale nejsem si jistej jestli budou fungovat s nově zkompilovanými verzemi, už si to nepamatuju...