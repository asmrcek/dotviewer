import "../styles/dotviewer_app-splash.scss";

const splashScreenMarkup =
  `
<div id="splash-screen" class="splash-screen">
    <div class="splash-screen__loader"></div>

    <div class="splash-screen__text">
        loading<div class="splash-screen__text-dot1"></div><div class="splash-screen__text-dot2"></div><div class="splash-screen__text-dot3"></div>
    </div>

    <div class="splash-screen__info">
        <div class="splash-screen__info-logo"></div>
        <div>
            <div class="splash-screen__info-product-name">Dotviewer</div>
            <div class="splash-screen__info-product-web-link">www.dotviewer.com</div>
        </div>
    </div>
</div>
  `;

const splashScreenElementTemplate = document.createElement("template");
splashScreenElementTemplate.innerHTML = splashScreenMarkup;

document.body.appendChild (splashScreenElementTemplate.content);
