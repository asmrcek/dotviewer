import {BoxVolumeHandleGlyphKind} from "./BoxVolumeHandleGlyphKind";

// TODO deprecate

////////////////////////////////////////////////////////////////////////////////

/**
 * Events for limitbox handles. Similar to GraphNodeGlyphKind.ts.
 *
 * @see GraphNodeGlyphKind
 *
 * @mixin
 * @mixes {BoxVolumeHandleGlyphKind}
 */
function LimitboxHandleGlyphKind()
{
  // Don't write anything here, we don't execute this constructor.
}

LimitboxHandleGlyphKind.prototype =
{
  //////////////////////////////////////////////////////////////////////////////

  // IMPORTANT: don't define constructor!!!

  //////////////////////////////////////////////////////////////////////////////

  // Currently this mixin doesn't contain anything, but in future, it may.
  // Also it's cleaner to have limitbox handle kind mixin on limitbox handles,
  // rather than normal box volume kind mixin.

};

Object.assign (LimitboxHandleGlyphKind.prototype,
  BoxVolumeHandleGlyphKind.prototype,
);

////////////////////////////////////////////////////////////////////////////////

export {LimitboxHandleGlyphKind};
