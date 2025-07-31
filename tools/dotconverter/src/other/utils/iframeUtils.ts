
/**
 * Loads HTML file into the given iframe element.
 */
export function loadContentInIframe (iframeElem: HTMLIFrameElement, htmlFilePath: string)
{
  if (!iframeElem)
  {
    console.warn("No iframe given, cannot load content it.");

    return;
  }

  iframeElem.src = htmlFilePath;

  showIframe (iframeElem);

  return iframeElem;
}

export function hideIframe (iframeElem: HTMLIFrameElement)
{
  if (!iframeElem)
  {
    console.warn("No iframe given, cannot hide it.");

    return;
  }

  iframeElem.style.display = "none";

  return iframeElem;
}

export function showIframe (iframeElem: HTMLIFrameElement)
{
  if (!iframeElem)
  {
    console.warn("No iframe given, cannot show it.");

    return;
  }

  iframeElem.style.display = "";

  return iframeElem;
}
