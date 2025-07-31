import {confirmAlert, ReactConfirmAlertProps} from "react-confirm-alert";
import React from "../../../../node_modules/@types/react/index";
import {Omit} from "../../../other/utils/typeHelpers";

import i18n from "../../../translation/i18n";

////////////////////////////////////////////////////////////////////////////////

type ConfirmDialogOpts = Omit<ReactConfirmAlertProps, "message" | "buttons"> &
  {
    // The library actually doesn't require the message to be string, it can be
    // any React node. And we do pass react nodes as messages sometimes.
    message: string | React.ReactNode,

    buttons?: Array<{
      label: string,
      // no need to have callback required as in original types
      onClick?: () => void,
    }>
  };

/**
 * Replacement for the confirmAlert() function of the "react-confirm-alert" NPM
 * package.
 *
 * It's just a wrapper around it that accepts different options than
 * the original method. Actually the options aren't different, only type of
 * .message property. I haven't found a way how to reliably overwrite type
 * of .message in the types declaration file of the react-confirm-alert so that's
 * why we have this wrapper.
 */
function createConfirmDialog (opts: ConfirmDialogOpts)
{
  return confirmAlert (opts);
}

export function createOkCancelDialog (
  {
    title,
    message,
    okCallback,
    cancelCallback,
  }:
    {
      title: ConfirmDialogOpts["title"],
      message: ConfirmDialogOpts["message"],
      okCallback?: () => void,
      cancelCallback?: () => void,
    }
)
{
  return createConfirmDialog ({
    title,
    message,
    buttons: [
      {
        label: i18n.t("common:dialogs.ok"),
        onClick: okCallback,
      },
      {
        label: i18n.t("common:dialogs.cancel"),
        onClick: cancelCallback,
      }
    ]
  });
}
