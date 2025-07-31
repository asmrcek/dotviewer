import {ShowHideSlideForSubclassesMixin} from "../../../../other/SimpleAnimation/ShowHideSlideAnimation/ShowHideSlideForSubclassesMixin";

////////////////////////////////////////////////////////////////////////////////

/**
 * Mixin that gathers mixins applied to ContentWindow.js' "subclasses", i.e.
 * specific windows like AnnotationsWindow.js and such.
 *
 * @mixin
 * @mixes ShowHideSlideForSubclassesMixin
 */
function ContentWindowSubClassMixin()
{
  ShowHideSlideForSubclassesMixin.call(this);
}

Object.assign (ContentWindowSubClassMixin.prototype,
  ShowHideSlideForSubclassesMixin.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {ContentWindowSubClassMixin};
