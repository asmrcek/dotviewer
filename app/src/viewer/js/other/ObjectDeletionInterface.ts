/**
 * Mixin that exposes interface for deleting objects. If object use this mixin,
 * then we can delete it by calling appropriate method on its instance.
 *
 * The methods forwards the call to their object manager, which removes the
 * object from its list of instances, and call object's perform* method.
 * The mixin contains also default implementations of those. If you need
 * a different implementation of those, either re-implement them in that
 * object's constructor or better, create a new mixin from them and mix them
 * into object's prototype AFTER mixing in ObjectDeletionInterface.
 *
 * @param {ObjectManager} objectManager
 * @mixin
 */
function ObjectDeletionInterface ({objectManager})
{
  if (typeof this._objectManager !== "undefined")
  {
    this._objectManager = objectManager;
  }
}

Object.assign (ObjectDeletionInterface.prototype,
  {
    discard()
    {
      this._objectManager.discardInstance (this);
    },

    destroy()
    {
      this._objectManager.destroyInstance (this);
    },

    undoDiscard()
    {
      this._objectManager.undoDiscardInstance (this);
    },



    performDiscard ()
    {
      this.removeAllGlyphs();

      // TODO is this necessary when we removed all glyphs with the command above?
      // (the hide method probably sets .canReceiveEvents and other stuff to false, so probably necessary)
      this.hide ();
    },

    /**
     * Deletes the object. Unlike .discard(), this operation is irreversible!
     */
    performDestroy ()
    {
      this.discard();

      this._removeFromEventsReceivers();
    },

    performUndoDiscard()
    {
      // TODO method which undoes .discard
    },
  });

////////////////////////////////////////////////////////////////////////////////

export {ObjectDeletionInterface};
