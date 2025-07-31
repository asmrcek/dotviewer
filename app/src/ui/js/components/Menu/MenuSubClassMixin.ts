import {ShowHideSlideForSubclassesMixin} from "../../other/SimpleAnimation/ShowHideSlideAnimation/ShowHideSlideForSubclassesMixin";

////////////////////////////////////////////////////////////////////////////////

/**
 * @mixin
 * @mixes ShowHideSlideForSubclassesMixin
 */
function MenuSubClassMixin()
{
  ShowHideSlideForSubclassesMixin.call (this);
}

Object.assign (MenuSubClassMixin.prototype,
  ShowHideSlideForSubclassesMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {MenuSubClassMixin};
