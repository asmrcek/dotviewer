import React from "react";

////////////////////////////////////////////////////////////////////////////////

export function computeMaxWidthForTooltip()
{
  // Make it smaller a bit to account for scrollbar (better to
  // use document.body.clientWidth but I read that it doesn't reflect
  // device orientation). Still not sure about landscape mode on mobile,
  // whether it will work okay or not.
  const availableWidth: number = Math.round (window.innerWidth * 0.9);

  // in any case, limit width to 600px max
  const maxWidthForTooltip: number = Math.min (600, availableWidth);

  return maxWidthForTooltip;
}

export function processTooltipText (text: any): React.ReactElement
{
  if (typeof text !== "string")
  {
    throw new Error("Cannot process tooltip text, it's not string.");
  }

  let contentAsText = text;

  // TODO experimental. Maybe ditch our custom syntax and just write span elements directly into translations? more fool-proof and more flexibility...
  contentAsText = contentAsText.replace (/\*\*(.*)\*\*/g, (match, captureGroup1) =>
    {
      return `<strong>${captureGroup1}</strong>`;
    }
  );

  contentAsText = contentAsText.replace (/\+\+([A-Za-z0-9_-]*)\+\+/g, (match, captureGroup1) =>
    {
      return `<span class="monospaced">${captureGroup1}</span>`;
    }
  );

  const contentAsElem = (
    <span dangerouslySetInnerHTML={{__html: contentAsText}} />
  );

  return contentAsElem;
}
