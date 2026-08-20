# Dokumentace – Dotviewer

Tento soubor obsahuje stručnou historii vývoje aplikace Dotviewer/Dotconverter a poznámky ohledně některých částí implementace.

> 💡 Ve složce s tímto souborem se taktéž nachází dokumentace k různým částem aplikace (psáno v angličtině). Pozor na to, že některé části nemusí být zcela aktuální.

## Dotviewer

Vývoj aplikace (tehdy ještě pod pracovním názvem **Pointcloud viewer**) začal na podzim 2015. Aplikace vychází z open-source projektu [Potree](https://github.com/potree/potree), konkrétně cca z verze `1.2`/`1.3` (tehdejší verze Potree).

> 💡 Cílem aplikace bylo poskytovat online prohlížení mračen pro zákazníky G4D a plánovala se také realizace "pro veřejnost" ve formě SaaS. Z plánů na SaaS postupem času sešlo a realizace nebyla dokončena.

První verze aplikace byly to samé co Potree s tím, že tam byla naroubovaná nová/změněná funkcionalita a UI. Architektura Potree ve smyslu softwaru však byla dost nepřehledná a činila vývoj obtížným. Neexistovala ani žádná pipeline starající se o bundling aplikace (vyplývalo z toho, že všechen kód se načítal pomocí `<script>` tagů, tj. žádný import/export). Vzhledem k tehdejším plánům s aplikací tak proběhla úprava většiny kódu při zachování stejné funkčnosti a aplikace se začala nazývat jako **Dotviewer**.

Úprava spočívala v celkové změně architektury aplikace i většiny jejich dílčích částí. V rámci dalšího vývoje byl také změnen způsob implementace některých součástí, např. kvůli výkonu se picking bodů provádí pomocí textury.

> 💡 Potree se v té době stálo vyvíjelo a některé jeho nově přidané funkcionality/bugfixy byly do naší aplikace backportovány. Postupem času se ovšem architektura samotného Potree změnila natolik, že backport nových funkcionalit nebyl z praktických důvodů reálný.

V létě 2018 byla dokočena nová architektura, zapracovány další nové funkce, vyladěno UX i nové UI. Dostupné online vizualizace mračen na G4D serverech používají z 99% právě tuto verzi (stav k počátku 2026).

> ℹ️ Tato "stará" verze aplikace je dostupná v git commitu označeným tagem `v_07_2018`.

Poté vývoj pokračoval – další vylepšení architektury a přidání funkcionalit (včetně experimentální funkcionality, zejména zobrazování CAD souborů), práce související s přípravou na komunikaci s backendem, začal se používat TypeScript.

Během tohoto období se nasekal trochu technický dluh. V létě (cca červen) 2019 práce na aplikaci ustaly, takže technický dluh i rozpracované věci se už nikdy nevyřešily. V létě 2025 byla provedena aktualizace závislostí, aby šla aplikace nainstalovat a spustit na moderních PC. 

> ℹ️ Tato "nová" verze aplikace je dostupná v git commitu označeným tagem `v_06_2019` (nachází se na hlavní branchi repozitáře).

Na začátku 2026 proběhla další aktualizace závislostí a především proběhly opravy některých nejzávažnějších/nejviditelnějších bugů.

## Dotconverter

Vizualizace bodových mračen je konceptuálně jednoduchá. Každý bod mračna má definovanou 3D pozici a obvykle i další atributy, typicky barvu. Stačí tedy pro zvolený pohled kamery každý bod vykreslit na odpovídající pozici v jeho barvě.

Problém v praxi však je, že běžné soubory s mračny jsou velmi velké (typicky v rámci GB) a obsahuji enormní množství bodů (typicky desítky milionů). S takovými soubory nelze ve webovém prohlížeči pracovat.

Tento problém se řeší jednorázovým předzpracováním souboru s mračnem, které spočívá v převodu na tzv. runtime formát. Runtime formát je navržen tak, aby aplikace ve webovém prozlížeči nemusela soubor stahovat celý – místo toho se chytře stahují jen malé části souboru, které obsahují informace pouze o těch bodech, které by se v danou chvíli měly vykreslit.

**Potree** (a tedy i **Dotviewer**) používá jako runtime formát datovou strukturu využívající konceptu octree. Pro převod souborů s mračny na tento runtime formát slouží [PotreeConverter](https://github.com/potree/PotreeConverter), což je konzolový program.

**Dotconverter** je klasický desktop program pro Windows, který má (velmi základní) UI a umožňuje provést převod mračna na runtime formát a rovnou vygenerovat složku s **Dotviewerem**, který mračno v runtime formátu načítá a zobrazuje. Takovou složku lze nahrát na server a zpřístupnit tak mračno pro prohlížení online. Pro převod mračen se v **Dotconverteru** interně stále používá **PotreeConverter** (spustí se s odpovídajícmi argumenty na základě zadaných hodnot v UI).

**Dotconverter** je ve skutečnosti webová aplikace a její spuštění ve formě desktop programu umožňuje framework [Electron](https://www.electronjs.org/). Zdrojový kód lze upravovat přímo v odpovídajících souborech (`index.html` a `renderer.js` uvnitř `dotconverter/resources/app/`), žádná kompilace není nutná.

> 💡 Tímto způsobem by se aplikace neměly delat. Správně to mělo být tak, že je normálně zdroják ve formě JS projektu a z toho se vygeneruje Electron aplikace, ne že je Electron aplikace a uvnitř ní se rovnou upravují věci. Bylo to tenkrát šité horkou jehlou.

Existuje i nová **rozpracovaná** verze **Dotconverteru** (v `tools/dotconverter`), která obsahuje nové UI a vylepšenou funkcionalitu. Toto je důvod, proč se ve zdrojovém kódu Dotvieweru pracuje např. nejen s `cloud.js` (informace, které při převodu standardně vytváří **PotreeConverter**), ale také s `manifest.json` (**dodatečné** informace, které při, resp. po převodu vytváří nový **Dotconverter**) – je to kvůli tomu, aby bylo možné v aplikaci zobrazovat nejen mračna, ale i CAD modely.

Narozdíl od Dotvieweru, pro který byly v 2025/2026 aktualizovány závislosti, pro tuto novou rozpracovanou verzi Dotconverteru nebyly, takže bez odpovídajících aktualizací patrně fungovat nebude.

## Poznámky ohledně implementace Dotvieweru

### Architektura

Architektura aplikace (zejména části týkající se zpracovávání a zobrazování mračen) je přijatelná, dá se s ní rozumně pracovat.

Části aplikace zajišťující měření a zobrazení symbolů jsou trochu divočejší a překomplikované.

### CAD funkcionalita

CAD funkcionalita se ukázala jako slepá ulička. Je nereálné z CAD programů exportovat CAD modely ve formě, která by byla potřeba. Exportovaný mesh je často v pořádku (ale ne vždy), problém je však s informacemi o jednotlivých částech (např. vrstvy).

### UI

V implementaci UI je dost technického dluhu a ad-hoc fixů, občas nevhodné provedení, nepřehledné styly.

Trochu zmateční věcí je store/state UI aplikace a synchronizace hodnot v něm s hodnotami z aplikace (hlavně z three.js datových struktur, např. hodnota far plane kamery, pozice středu otáčení kamery apod.). Tato zmatečnost je nejen v kódu UI, prosakuje i do kódu aplikace jako takové. 

Jsou to různé části kódu vypadající nějak takto:

```ts
// ...

this._storeWatcher.watchChange(
{
  selector: currentCameraNavigationCameraTargetSelector,
  changeCallback: (value: ReturnType<typeof currentCameraNavigationCameraTargetSelector>) =>
  {
    this._target.fromArray(value);

    this.updatePosition (value);
  },
  fireOnInit: false,
  propertyName: "camera target",
});

// ...

this._storeWatcher.dispatchWithGuard (
  currentCameraNavigationCameraPositionSelector,
  changeCurrentCameraNavigationCameraPosition (position)
);

// ... nekdy take veci typu:

if (cameraNavigation.cameraFovPerspective != null)
{
  this._cameraThreePerspective.fov = cameraNavigation.cameraFovPerspective;
  this._storeWatcher.dispatchNoGuard (
    currentCameraNavigationCameraFovPerspectiveSelector,
    changeCurrentCameraNavigationCameraFovPerspective (cameraNavigation.cameraFovPerspective)
  );
}
```

Jde o to, že v UI potřebujeme informace o aktuálních hodnotách některých věcí, které žijí v aplikaci – typicky v three.js datových strukturách. U některých věcí umožňujeme změnu těchto hodnot z UI, a obecně chceme být schopní spoustu těchto věcí změnit v průběhu aplikace (nejen z UI, i z kódu). Jde tedy vlastně o problematiku 2-way bindingu/synchronizace.

Zvolená forma realizace synchronizace je však komplikovaná, náchylná na chyby, a často se člověk potýká s různými race-conditions, kdy se něco neaktualizuje jak má.

V UI je reálné provádět dílčí úpravy, cokoliv komplexnějšího by bylo velmi náročné a riskantní na bugy.

Ideálním řešením by bylo zahodit celé UI (včetně částí v samotné aplikaci týkající se synchronizace), použít moderní SPA framework (klidně znovu React) a UI framework, a synchronizaci vyřešit chytřeji a vyhnout se tak řešení zapeklitého problému "zacyklení aktualizace" (změna v naslouchané three.js struktuře notifikuje UI a to u sebe změní hodnotu ➡️ změna v UI notifikuje three.js a to u sebe změní hodnotu ➡️ změna v naslouchané three.js struktuře notifikuje UI a to u sebe změní hodnotu ➡️ ...), která je důvodem problémů s aktuálním řešením.

### Globální proměnné na window

V různých částech aplikace se přistupuje ke globálním proměnným přišpendelným na `window`. To není dobře, ale je to tak jak to je. Pozor na to.

### Addony (share link a logo)

V určité chvíli se do aplikace přidala funkcionalita share linku (zachycující aktuální state aplikace – pohled na model, nastavení apod.) a zobrazení loga aplikace a G4D.

Z nejrůznějších historických důvodů byla funkcionalita realizována ad-hoc ve formě dodatečného JS skriptu (musí se manuálně přidat do HTML souboru s aplikací co vyleze z Dotconverteru). Skript přistupuje k vnitřnostem aplikace přes globální proměnné a provádí co má.

Je to velmi nepraktické jak pro vývojáře, tak pro autory vizualizací co převádějí mračna v Dotconverteru. Optimální by bylo integrovat do aplikace.

### Kompilace a bundling

Kompilace probíhá pomocí Webpacku. Trvá kolem 10s (závisí na PC) a config je trochu nepřehledný. Použití nějakého moderního bundleru by kompilaci značně urychlilo a zpřehlednilo config, ale není to asi věc, na které by se vyplatilo trávit čas...

### Závislosti

Aplikace používá velmi staré závislosti. Bylo by ideální je aktualizovat (už jenom proto, že některé obsahují bezpečností díry, ačkoliv pro nás by tam nemělo být nic zásadního, doufám).

U aktualizace three.js by se muselo dávat velký pozor, protože za tu dobu se spousta věcí změnila a spousta věcí se stala deprecated.

### TypeScript, různé JS patterny

Aplikace používá TS, ale hodně souborů jsou v podstatě jen JS soubory s koncovkou TS, takže v nich nemáme type-safety ani autocomplete (nebyl čas na to je korektně převést do TS). Pozor na to.

Často se také používají různé JS patterny, které ztěžují život jak TS, tak nám – např. mixiny, dědičnost pomocí ES5 způsobu (`.call()` apod.). V případném novém kódu bych se tomu doporučoval vyhnout.

### GLSL shadery

Kód shaderů obsahuje spoustu na pohled zvláštních věcí, např.:

```
#include <pointcloud__macros>
```

```
$pointcloud__point_sizing
```

```
// @extern visualize_.*;
// @extern INJECT_filterRange_.*;
```

GLSL nemá klasické importy/exporty, takže modularizace funkcí apod. se musí řešit manuálně, což přesně děláme. Shadery jsou na základě těchto zvláštních instrukcí skládány dohromady compile-time pomocí speciálního shader loaderu. Některé instrukce (`@extern`) se týkají obfuskace shaderů.

Dnes by bylo jednodušší (a přehlednější) mít GLSL kód ve formě template stringů a všechno tohle řešit na úrovni JS/TS. Skládání shaderů by pak probíhalo triviálně. Obfuskaci neřešit, stejně je zbytečná (maximálně odstranit komentáře). 
