////////////////////////////////////////////////////////////////////////////////

/**
 * Settings for concrete navigation types. Each type differs a little bit.
 */

////////////////////////////////////////////////////////////////////////////////

// TODO add .allowedForOrtho property?

type NavigationSettings =
  {
    panSpeedKeyboard: number,
    rotationSpeed: number,
  };

export type OrbitNavigationSettings = NavigationSettings &
  {
    panSpeedMouse: number,
    dollySpeed: number,
  };

export type FlyNavigationSettings = NavigationSettings &
  {
    panSpeedMouse: number,
  };

export type DragNavigationSettings = NavigationSettings &
  {
    dollySpeed: number,
  };
