import {Action} from "redux";
import {Uuid} from "../../types/types";

////////////////////////////////////////////////////////////////////////////////

// TODO Will we even need those? Maybe not.

/**
 * Template for all actions in our application.
 */
export interface FluxStandardAction extends Action
{
  payload:
    {
      value: any,

      [extraProps: string]: any;
    };
}

/**
 * Action associated with some serializable application object.
 */
export interface SerializableObjectAction extends FluxStandardAction
  {
    payload:
      {
        /**
         * UUID of the serializable object.
         */
        uuid: Uuid,

        value: any,
      }
  }
