/**
 * For use with non-relative original links.
 */
const G4D_SERVER_PATH = "https://g4d.masterinter.net/";

/**
 * Paths to selected pointclouds from the G4D server (as seen on the server,
 * i.e. it's not real URL) along with some info about them.
 *
 * **Note: May not be in sync with `ALL_POINTCLOUD_PATHS`.**
 *
 * This object is generally more useful for testing than `ALL_POINTCLOUD_PATHS`,
 * but if you want to add a new path, you need to know information associated with
 * the corresponding pointcloud (you can find out e.g. from the running app
 * manually from console by accessing exposed global variables, or doing it
 * automatically through a script using a headless browser).
 *
 * Available info:
 * - `url` - path to the folder with the pointcloud app as seen on the server
 * - `edl` - whether EDL was turned on/off for the pointcloud at the moment when
 * the data was captured (in most cases, this being `true` means that the pointcloud
 * has no colors, though there are also few cases of pointcloud with colors that
 * had EDL on as well)
 * - `pointcloudDiagonal` - length of the pointcloud's tight bounding box
 * diagonal (you can treat this as an information telling you how large
 * the pointcloud is in world units, which are usually meters)
 *
 * @type {{url: string, edl: boolean, pointcloudDiagonal: number}[]}
 */
const ALL_POINTCLOUD_PATHS_WITH_INFO =
  [
    {url: '/var/www/html/NPU/Plasy/Plasy_chodby_2018-10-10', edl: true, pointcloudDiagonal: 89},
    {url: '/var/www/html/NPU/Medenec', edl: true, pointcloudDiagonal: 83},
    {url: '/var/www/html/NPU/Horsovsky_Tyn/pointcloud', edl: true, pointcloudDiagonal: 15},
    {url: '/var/www/html/Unipetrol/Kulovy_zasobnik/pointcloud', edl: false, pointcloudDiagonal: 35},
    {url: '/var/www/html/Unipetrol/Unipetrol_S4001', edl: true, pointcloudDiagonal: 25},
    {url: '/var/www/html/MK/Klaster_Libejovice', edl: true, pointcloudDiagonal: 99},
    {url: '/var/www/html/Sample/stavba/Terrestrial_laser_scanner', edl: true, pointcloudDiagonal: 20},
    {url: '/var/www/html/Sample/stavba/Mobile_laser_scanner', edl: true, pointcloudDiagonal: 20},
    {url: '/var/www/html/Sample/prumysl/_Leica_RTC360/Online', edl: true, pointcloudDiagonal: 14},
    {url: '/var/www/html/Sample/prumysl/_FARO_Orbis/Online', edl: true, pointcloudDiagonal: 15},
    {url: '/var/www/html/Intecha/Kolona_DA401_Deethanizer', edl: false, pointcloudDiagonal: 60},
    {url: '/var/www/html/Demo/point_cloud/technologie', edl: false, pointcloudDiagonal: 55},
    {url: '/var/www/html/Demo/Most', edl: true, pointcloudDiagonal: 527},
    {url: '/var/www/html/ArcheoPro/Vinor_tvrz', edl: false, pointcloudDiagonal: 103},
    {url: '/var/www/html/Peem/Prachovice-PCIM', edl: true, pointcloudDiagonal: 66},
    {url: '/var/www/html/Peem/20-73_Prachovice', edl: true, pointcloudDiagonal: 63},
    {url: '/var/www/html/Peem/Caslav/pointcloud', edl: true, pointcloudDiagonal: 123},
    {url: '/var/www/html/Peem/Prachovice_vymenik/pointcloud/Prachovice_vymenik', edl: true, pointcloudDiagonal: 63},
    {url: '/var/www/html/Mondi/pointcloud/2023_Kalove_pole/Kalove_pole', edl: false, pointcloudDiagonal: 986},
    {url: '/var/www/html/Mondi/pointcloud/2022_C102_odkorneni', edl: true, pointcloudDiagonal: 105},
    {url: '/var/www/html/Mondi/pointcloud/2023_Vapenna_pec/C301_C303_C304_C305_C307_C315_C335_C386_C398_AB_0223', edl: true, pointcloudDiagonal: 257},
    {url: '/var/www/html/Mondi/pointcloud/2021_Belirna', edl: false, pointcloudDiagonal: 109},
    {url: '/var/www/html/Mondi/pointcloud/2019_Mondi_reaktory', edl: true, pointcloudDiagonal: 49},
    {url: '/var/www/html/Mondi/pointcloud/2018_Mondi_sila', edl: true, pointcloudDiagonal: 134},
    {url: '/var/www/html/Mondi/pointcloud/2017_Mondi_B', edl: true, pointcloudDiagonal: 146},
    {url: '/var/www/html/Mondi/pointcloud/TG5/pointcloud/MO_TG5_2_7', edl: true, pointcloudDiagonal: 33},
    {url: '/var/www/html/Mondi/pointcloud/2020_Kamyr_vytah', edl: true, pointcloudDiagonal: 83},
    {url: '/var/www/html/ZVVZ/23-98_Trmice_spalovna', edl: false, pointcloudDiagonal: 91},
    {url: '/var/www/html/ZVVZ/Plzenska_teplarna', edl: true, pointcloudDiagonal: 48},
    {url: '/var/www/html/Muzeum_CR/pointcloud/jama', edl: false, pointcloudDiagonal: 12},
    {url: '/var/www/html/Staeg_Stavby', edl: true, pointcloudDiagonal: 74},
    {url: '/var/www/html/Thermogas_Profibau/Pravonin_anonymized/pointcloud', edl: false, pointcloudDiagonal: 97},
    {url: '/var/www/html/CVUT_FSV/pointcloud/vratek_haspl', edl: true, pointcloudDiagonal: 3},
    {url: '/var/www/html/CVUT_FSV/pointcloud/drevo', edl: true, pointcloudDiagonal: 2},
    {url: '/var/www/html/CVUT_FSV/pointcloud/KutnaHora_Jama_color', edl: false, pointcloudDiagonal: 67},
    {url: '/var/www/html/CVUT_FSV/pointcloud/KutnaHora_celek_color', edl: false, pointcloudDiagonal: 79},
    {url: '/var/www/html/CVUT_FSV/pointcloud/Stola', edl: true, pointcloudDiagonal: 220},
    {url: '/var/www/html/CVUT_FSV/pointcloud/ruin', edl: false, pointcloudDiagonal: 38},
    {url: '/var/www/html/VFN_Praha/pointcloud/Apolinar_cisteni_02', edl: false, pointcloudDiagonal: 15},
    {url: '/var/www/html/Skoda_Auto/pointcloud/m11b_lakovna', edl: false, pointcloudDiagonal: 17},
    {url: '/var/www/html/Geosan_Metrostav/KVCL', edl: true, pointcloudDiagonal: 141},
    {url: '/var/www/html/Letiste_Praha/ZAO', edl: false, pointcloudDiagonal: 143},
    {url: '/var/www/html/_old/demo/SMB_komin_2018/Komin_RGB', edl: false, pointcloudDiagonal: 203},
    {url: '/var/www/html/_old/demo/zamek_kinskych', edl: false, pointcloudDiagonal: 145},
    {url: '/var/www/html/_old/demo/SvMoric', edl: false, pointcloudDiagonal: 66},
    {url: '/var/www/html/_old/demo/narodniDum', edl: false, pointcloudDiagonal: 98},
    {url: '/var/www/html/_old/demo/ceskyKrumlov', edl: false, pointcloudDiagonal: 518},
    {url: '/var/www/html/_old/demo/Kolin_Sv_B_cloud', edl: false, pointcloudDiagonal: 248},
    {url: '/var/www/html/_old/demo/Plasy_2018/Plasy_kaple_2018-10-10', edl: false, pointcloudDiagonal: 25},
    {url: '/var/www/html/_old/demo/mauricius', edl: true, pointcloudDiagonal: 288},
    {url: '/var/www/html/_old/demo/muzeum_hk', edl: false, pointcloudDiagonal: 107},
    {url: '/var/www/html/_old/demo/kolin_chram/pointcloud', edl: true, pointcloudDiagonal: 101},
    {url: '/var/www/html/_old/demo/tuskov2', edl: true, pointcloudDiagonal: 74},
  ].sort((first, second) => first.pointcloudDiagonal - second.pointcloudDiagonal);

/**
 * Paths to selected pointclouds from the G4D server (as seen on the server,
 * i.e. it's not real URL). It's a raw string where each line corresponds to
 * a single path.
 *
 * **Note: May not be in sync with `ALL_POINTCLOUD_PATHS_WITH_INFO`.**
 *
 * This object is generally less useful for testing than `ALL_POINTCLOUD_PATHS_WITH_INFO`,
 * but it's simple and qucik to add a new path.
 *
 * @type {string}
 */
const ALL_POINTCLOUD_PATHS = String.raw`
/var/www/html/NPU/Plasy/Plasy_chodby_2018-10-10
/var/www/html/NPU/Medenec
/var/www/html/NPU/Horsovsky_Tyn/pointcloud
/var/www/html/Unipetrol/Kulovy_zasobnik/pointcloud
/var/www/html/Unipetrol/Unipetrol_S4001
/var/www/html/MK/Klaster_Libejovice
/var/www/html/Sample/stavba/Terrestrial_laser_scanner
/var/www/html/Sample/stavba/Mobile_laser_scanner
/var/www/html/Sample/prumysl/_Leica_RTC360/Online
/var/www/html/Sample/prumysl/_FARO_Orbis/Online
/var/www/html/Intecha/Kolona_DA401_Deethanizer
/var/www/html/Demo/point_cloud/technologie
/var/www/html/Demo/Most
/var/www/html/ArcheoPro/Vinor_tvrz
/var/www/html/Peem/Prachovice-PCIM
/var/www/html/Peem/20-73_Prachovice
/var/www/html/Peem/Caslav/pointcloud
/var/www/html/Peem/Prachovice_vymenik/pointcloud/Prachovice_vymenik
/var/www/html/Mondi/pointcloud/2023_Kalove_pole/Kalove_pole
/var/www/html/Mondi/pointcloud/2022_C102_odkorneni
/var/www/html/Mondi/pointcloud/2023_Vapenna_pec/C301_C303_C304_C305_C307_C315_C335_C386_C398_AB_0223
/var/www/html/Mondi/pointcloud/2021_Belirna
/var/www/html/Mondi/pointcloud/2019_Mondi_reaktory
/var/www/html/Mondi/pointcloud/2018_Mondi_sila
/var/www/html/Mondi/pointcloud/2017_Mondi_B
/var/www/html/Mondi/pointcloud/TG5/pointcloud/MO_TG5_2_7
/var/www/html/Mondi/pointcloud/2020_Kamyr_vytah
/var/www/html/ZVVZ/23-98_Trmice_spalovna
/var/www/html/ZVVZ/Plzenska_teplarna
/var/www/html/Muzeum_CR/pointcloud/jama
/var/www/html/Staeg_Stavby
/var/www/html/Thermogas_Profibau/Pravonin_anonymized/pointcloud
/var/www/html/CVUT_FSV/pointcloud/vratek_haspl
/var/www/html/CVUT_FSV/pointcloud/drevo
/var/www/html/CVUT_FSV/pointcloud/KutnaHora_Jama_color
/var/www/html/CVUT_FSV/pointcloud/KutnaHora_celek_color
/var/www/html/CVUT_FSV/pointcloud/Stola
/var/www/html/CVUT_FSV/pointcloud/ruin
/var/www/html/VFN_Praha/pointcloud/Apolinar_cisteni_02
/var/www/html/Skoda_Auto/pointcloud/m11b_lakovna
/var/www/html/Geosan_Metrostav/KVCL
/var/www/html/Letiste_Praha/ZAO
/var/www/html/_old/demo/SMB_komin_2018/Komin_RGB
/var/www/html/_old/demo/zamek_kinskych
/var/www/html/_old/demo/SvMoric
/var/www/html/_old/demo/narodniDum
/var/www/html/_old/demo/ceskyKrumlov
/var/www/html/_old/demo/Kolin_Sv_B_cloud
/var/www/html/_old/demo/Plasy_2018/Plasy_kaple_2018-10-10
/var/www/html/_old/demo/mauricius
/var/www/html/_old/demo/muzeum_hk
/var/www/html/_old/demo/kolin_chram/pointcloud
/var/www/html/_old/demo/tuskov2
`;

function insertLinksToPage({pointcloudPathsToUse, writeOriginalLinks, useRelativePathForOriginalLinks})
{
  // stuff in this folder on the server is generally accessible online
  const PATH_TO_WEB_FOLDER_ON_SERVER = "/var/www/html/";

  // The next path assume that you store this file (and HTML which imports it)
  // e.g. in the `/var/www/html/Demo_interni/dotv` on the server.
  // Compiled dotviewer app is then assumed to be stored in `/var/www/html/Demo_interni/dotv/dotviewer_standard`

  // ! watch out, this depends on where dotviewer.html file is saved on the server
  // (should be in the dotviewer_standard/ subfolder in the location where THIS
  // file is saved)
  const RELATIVE_PATH_TO_WEB_FOLDER_ON_SERVER_FROM_DOTVIEWER_FILE = "../../../";

  const RELATIVE_PATH_TO_WEB_FOLDER_ON_SERVER_FROM_THIS_FILE = "../../";

  const DOTVIEWER_APP_FOLDER_FROM_THIS_FILE = "dotviewer_standard";
  const DOTVIEWER_HTML_FILENAME = "dotviewer.html";

  // usual path to the folder with the pointcloud as seen from
  // the Dotviewer app root (app loads pointcloud from there)
  const STANDARD_POINTCLOUD_DATA_FOLDER_IN_APP = "pointcloud/";

  const pathsHaveInfo = typeof pointcloudPathsToUse !== "string";

  function processPaths ()
  {
    const pointcloudPaths = pathsHaveInfo ? pointcloudPathsToUse : pointcloudPathsToUse.trim().split("\n");

    const pathsInfo = pointcloudPaths.map(pcPathOrInfo =>
    {
      const pcPath = pathsHaveInfo ? pcPathOrInfo.url : pcPathOrInfo;

      const pathTitle = pcPath.replace(PATH_TO_WEB_FOLDER_ON_SERVER, "");
      const finalPath = (() =>
      {
        // links for viewing the pointcloud using the Dotviewer which
        // is bundled along with it (it will just open the app's
        // HTML inside the path)
        if (writeOriginalLinks)
        {
          return pcPath.replace(
            PATH_TO_WEB_FOLDER_ON_SERVER,
            useRelativePathForOriginalLinks ? RELATIVE_PATH_TO_WEB_FOLDER_ON_SERVER_FROM_THIS_FILE : G4D_SERVER_PATH
          ).concat(`/${DOTVIEWER_HTML_FILENAME}`);
        }

        // link for viewing the pointcloud using the testing Dotviewer
        // build which is assumed to be in the same folder as THIS file
        return pcPath.replace(
          PATH_TO_WEB_FOLDER_ON_SERVER,
          RELATIVE_PATH_TO_WEB_FOLDER_ON_SERVER_FROM_DOTVIEWER_FILE
        ).concat(`/${STANDARD_POINTCLOUD_DATA_FOLDER_IN_APP}`);
      })();

      return {
        pathTitle,
        finalPath,
        pointcloudInfo: pathsHaveInfo ? pcPathOrInfo : undefined
      };
    });

    return pathsInfo;
  }

  const pathsInfo = processPaths();

  const ELEM_WHERE_TO_INSERT_LINKS = document.querySelector("#pointcloud-links-list");

  // clear any potentially existing content inside
  ELEM_WHERE_TO_INSERT_LINKS.innerHTML = "";

  let lastListItemElemOfClickedLink;

  for (const {pathTitle, finalPath, pointcloudInfo} of pathsInfo)
  {
    const listItemElem = document.createElement("li");
    listItemElem.style.cssText = `
      margin-bottom: 12px;
    `;
    ELEM_WHERE_TO_INSERT_LINKS.append(listItemElem);

    // (we'll insert everything related to the link into the content elem)
    const listItemContentElem = document.createElement("div");
    listItemContentElem.style.cssText = `
    display: flex;
    column-gap: 0.5rem;
    align-items: center;
    `;

    listItemElem.append(listItemContentElem);

    // EDL info
    if (pointcloudInfo)
    {
      const {edl} = pointcloudInfo;

      const edlBadge = document.createElement("div");
      edlBadge.textContent = `EDL`;

      if (edl)
      {
        edlBadge.style.color = "green";
      }

      if (!edl)
      {
        edlBadge.style.color = "red";
        edlBadge.style.textDecoration = "line-through";
      }

      listItemContentElem.append(edlBadge);
    }

    // Link itself
    {
      const linkElem = document.createElement("a");
      linkElem.target = "_blank";
      linkElem.text = pathTitle;
      listItemContentElem.append(linkElem);

      if (writeOriginalLinks)
      {
        linkElem.href = finalPath;
      }
      else
      {
        // we can run the app while specifying a concrete pointcloud to load
        // using a query param, although currently it only works pointclouds
        // stored on the same server (because for now, app is able to handle
        // only relative paths)
        linkElem.href = `${DOTVIEWER_APP_FOLDER_FROM_THIS_FILE}/${DOTVIEWER_HTML_FILENAME}?pointcloud=${finalPath}`;
      }

      linkElem.addEventListener("mouseup", (ev) =>
      {
        const button = ev.button;

        const [LEFT_BUTTON, RIGHT_BUTTON] = [0, 1];

        if ((button !== LEFT_BUTTON) && (button !== RIGHT_BUTTON))
        {
          console.log("Clicked, but not with left or right button.");

          return;
        }

        // for left button clicks, defer style change until the browser opens
        // a new window and focuses it
        const styleChangeDeferTimeMs = button === LEFT_BUTTON ? 250 : 0;

        setTimeout(() =>
        {
          if (lastListItemElemOfClickedLink)
          {
            lastListItemElemOfClickedLink.style.background = null;
            lastListItemElemOfClickedLink.style.padding = null;
          }

          listItemElem.style.background = "rgba(197, 217, 255, 0.6)";
          listItemElem.style.padding = "1rem";

          lastListItemElemOfClickedLink = listItemElem;
        }, styleChangeDeferTimeMs);
      });
    }

    // Size info
    if (pointcloudInfo)
    {
      const {pointcloudDiagonal} = pointcloudInfo;

      if (pointcloudDiagonal != null)
      {
        let sizeAliasAndCoeff = ["", 0];

        if (pointcloudDiagonal <= 5) sizeAliasAndCoeff = ["XS", 0.6];
        else if (pointcloudDiagonal <= 20) sizeAliasAndCoeff = ["S", 0.8];
        else if (pointcloudDiagonal <= 100) sizeAliasAndCoeff = ["M", 1];
        else if (pointcloudDiagonal <= 300) sizeAliasAndCoeff = ["L", 1.25];
        else if (pointcloudDiagonal <= 600) sizeAliasAndCoeff = ["XL", 1.5];
        else sizeAliasAndCoeff = ["XXL", 1.75];

        const [sizeAlias, sizeCoeff] = sizeAliasAndCoeff;

        const diagonalBadge = document.createElement("div");
        diagonalBadge.textContent = `${sizeAlias} (size = ${pointcloudDiagonal.toFixed(0)})`;

        diagonalBadge.style.cssText = `
        border: 1px solid gray;
        padding: 1px 2px;
        font-size: ${1*sizeCoeff}rem;
        
        `;

        listItemContentElem.append(diagonalBadge);
      }
    }
  }
}


//insertLinksToPage({pointcloudPathsToUse: ALL_POINTCLOUD_PATHS_WITH_INFO, writeOriginalLinks: false});
