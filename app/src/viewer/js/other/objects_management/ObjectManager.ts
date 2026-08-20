
////////////////////////////////////////////////////////////////////////////////

import {BoxVolumePlain} from "../../volume/BoxVolumePlain";
import {Limitbox} from "../../volume/Limitbox";
import {DistanceMeasurementGraph} from "../../graph/DistanceMeasurementGraph";
import {AngleMeasurementGraph} from "../../graph/AngleMeasurementGraph";
import {AreaMeasurementGraph} from "../../graph/AreaMeasurementGraph";
import {PointMeasurementGraph} from "../../graph/PointMeasurementGraph";

////////////////////////////////////////////////////////////////////////////////

export type ManagedApplicationObjects =
  PointMeasurementGraph |
  DistanceMeasurementGraph |
  AngleMeasurementGraph |
  AreaMeasurementGraph |
  Limitbox |
  BoxVolumePlain;

////////////////////////////////////////////////////////////////////////////////

/**
 * Class that holds list of object instances, of typically some "high-level"
 * application object like graph. The objects are supposed to be
 * of one type, e.g. distance graphs, angle graphs, box volumes etc.
 *
 * Allows for e.g. easy updating of all created instances, serialization, ...
 */
class ObjectManager<T extends ManagedApplicationObjects>
{
  /**
   * List of instances.
   */
  protected _instances: T[] = [];

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor ()
  {
    // empty, so far ...
  }

////////////////////////////////////////////////////////////////////////////////
// --- ACCESSSORS ---
////////////////////////////////////////////////////////////////////////////////

  getInstances ()
  {
    return this._instances;
  }

  getCntInstances()
  {
    return this._instances.length;
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // ADDITION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Adds an instance/s to the list.
   */
  addInstance (instances: T | T[])
  {
    //////////////////////////////////
    // SAFETY CHECKS
    //////////////////////////////////

    if (!instances)
    {
      throw new Error ("Cannot add instance/s to a list - no instances passed.");
    }

    if (!Array.isArray (instances))
    {
      instances = [instances];
    }

    //////////////////////////////////
    // ADDITION
    //////////////////////////////////

    (instances as T[]).forEach (instance =>
    {
      if (this._instances.indexOf (instance) !== -1)
      {
        console.warn (`The object is already in instances list. Object: `, instance);

        return;
      }

      this._instances.push (instance);
    });
  }

  //////////////////////////////////////////////////////////////////////////////
  // DELETION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Discards the instance. Discard operation is a delete operation that can
   * be undone (see .undoDiscardInstance() ).
   *
   * In practice, object that implement this method usually hide all associated
   * glyphs and stop receive events.
   */
  discardInstance (instance: T)
  {
    // FIXME add interface with .performDiscard() on all ManagedApplicationObjects
    if (!instance.performDiscard)
    {
      throw new Error ("The object doesn't have .discard method.");
    }

    instance.performDiscard ();
  }

  /**
   * Undoes previous discarding of the instance.
   *
   * In practice, object that implement this method usually show all associated
   * glyphs and start to receive events again.
   */
  undoDiscardInstance (instance: T)
  {
    // FIXME add interface with .performUndoDiscard() on all ManagedApplicationObjects
    if (!instance.performUndoDiscard)
    {
      throw new Error ("The object doesn't have .undoDiscard method.");
    }

    instance.performUndoDiscard ();
  }

  /**
   * Deletes the instance. The destroy operation is in principle irreversible,
   * i.e. the object instance can no longer be ever retrieved.
   */
  destroyInstance (instance: T)
  {
    // FIXME add interface with .performDestroy() on all ManagedApplicationObjects
    if (!instance.performDestroy)
    {
      throw new Error ("The object doesn't have .destroy method.");
    }

    instance.performDestroy ();

    this._removeInstance (instance);
  }

  /**
   * Removes an instance from the list.
   */
  protected _removeInstance (instance: T)
  {
    //////////////////////////////////
    // SAFETY CHECKS
    //////////////////////////////////

    if (!instance)
    {
      throw new Error ("Cannot remove instance from a list - no instance passed.");
    }

    //////////////////////////////////
    // REMOVAL
    //////////////////////////////////

    const instancePos = this._instances.indexOf (instance);

    if (instancePos === -1)
    {
      console.warn (`Cannot remove the object - it isn't in instances list. Object: `, instance);

      return;
    }

    this._instances.splice (instancePos, 1);
  }

  //////////////////////////////////////////////////////////////////////////////
  // UPDATING
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Calls .update() method of all instance from the list.
   */
  updateAllInstances (force = false)
  {
    // FIXME add interface with .update() to all ManagedApplicationObjects
    this._instances.forEach (instance => instance.update (force));
  }
}

////////////////////////////////////////////////////////////////////////////////

export {ObjectManager};
