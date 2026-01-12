import {RenderingUtils} from "../RenderingUtils";
import {Vector2} from "three";
import "testutils/customMatchers.js";

describe("conversion from WebGL coordinate system to NDC", () =>
{
  it ("converts WebGL coord -> NDC coord", () =>
  {
    expect (RenderingUtils.convertWebGlCoordToNdc (new Vector2 (0, 0), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (-1, -1));

    expect (RenderingUtils.convertWebGlCoordToNdc (new Vector2 (1920, 1080), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (1, 1));

    expect (RenderingUtils.convertWebGlCoordToNdc (new Vector2 (1920 / 2, 1080 / 2), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (0, 0));

    expect (RenderingUtils.convertWebGlCoordToNdc (new Vector2 (1920 / 2, 1080 / 4), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (0, -0.5));

    expect (RenderingUtils.convertWebGlCoordToNdc (new Vector2 (500, 700), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (-0.48, 0.296));
  });
});

describe("conversion from NDC coordinate system to WebGL", () =>
{
  it ("converts NDC coord -> WebGL coord", () =>
  {
    expect (RenderingUtils.convertNdcCoordToGl (new Vector2 (-1, -1), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (0, 0));

    expect (RenderingUtils.convertNdcCoordToGl (new Vector2 (1, 1), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (1920, 1080));

    expect (RenderingUtils.convertNdcCoordToGl (new Vector2 (0, 0), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (1920 / 2, 1080 / 2));

    expect (RenderingUtils.convertNdcCoordToGl (new Vector2 (0, -0.5), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (1920 / 2, 1080 / 4));

    expect (RenderingUtils.convertNdcCoordToGl (new Vector2 (-0.48, 0.296), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (499.2, 699.84));
  });
});

describe("conversion from NDC coordinate system to screen", () =>
{
  it ("converts NDC coord -> screen coord", () =>
  {
    expect (RenderingUtils.convertNdcCoordToScreen (new Vector2 (-1, -1), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (0, 1080));

    expect (RenderingUtils.convertNdcCoordToScreen (new Vector2 (1, 1), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (1920, 0));

    expect (RenderingUtils.convertNdcCoordToScreen (new Vector2 (0, 0), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (1920 / 2, 1080 / 2));

    expect (RenderingUtils.convertNdcCoordToScreen (new Vector2 (0, -0.5), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (1920 / 2, 810));

    expect (RenderingUtils.convertNdcCoordToScreen (new Vector2 (-0.48, 0.296), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (499.2, 380.16));
  });
});

describe("conversion from screen coordinate system to NDC", () =>
{
  it ("converts screen coord -> NDC coord", () =>
  {
    expect (RenderingUtils.convertScreenCoordToNdc (new Vector2 (0, 1080), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (-1, -1));

    expect (RenderingUtils.convertScreenCoordToNdc (new Vector2 (1920, 0), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (1, 1));

    expect (RenderingUtils.convertScreenCoordToNdc (new Vector2 (1920 / 2, 1080 / 2), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (0, 0));

    expect (RenderingUtils.convertScreenCoordToNdc (new Vector2 (1920 / 2, 810), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (0, -0.5));

    expect (RenderingUtils.convertScreenCoordToNdc (new Vector2 (499.2, 380.16), new Vector2 (1920, 1080)))
      .toEqualVector (new Vector2 (-0.48, 0.296));
  });
});
