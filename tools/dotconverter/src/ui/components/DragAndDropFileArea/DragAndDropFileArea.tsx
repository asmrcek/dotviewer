import React, {Component} from "react";
import update from "immutability-helper";
import classNames from "classnames";

import styles from "./DragAndDropFileArea.module.scss";
import {InlineTooltipHelp} from "../TooltipHelp/InlineTooltipHelp/InlineTooltipHelp";

////////////////////////////////////////////////////////////////////////////////

type Props =
  {
    /**
     * List of file formats that will be visually(!) listed as supported, e.g.
     * something like ["txt", "rtf"]. Only for information purposes! No
     * validation against this list is performed.
     */
    supportedFileFormats: string[],

    /**
     * Callback executed when a file is dropped onto the area. This callback may
     * contain a validation process (which will check, for example, if the
     * dropped file is in supported format).
     */
    onDropHandler (dataTransfer: DataTransfer),

    /**
     * Tooltip help content for the area.
     */
    tooltipHelpContent?: string | React.ReactElement,
  };

type State =
  {
    draggingOver: boolean,
  };

/**
 * Visual area for drag&dropping of files from disk.
 */
export class DragAndDropFileArea extends Component<Props, State>
{

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);
  }

  state: State =
    {
      draggingOver: false,
    };

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  private _setDraggingOver (isDragging: boolean)
  {
    this.setState (prevState =>
    {
      return update (prevState,
        {
          draggingOver:
            {
              $set: isDragging,
            }
        });
    });
  }

  private _turnOnDraggingOver = () =>
  {
    this._setDraggingOver (true);
  };

  private _turnOffDraggingOver = () =>
  {
    this._setDraggingOver (false);
  };

  private _handleDrop = (event) =>
  {
    event.preventDefault();
    event.stopPropagation();

    this._turnOffDraggingOver();

    this.props.onDropHandler (event.dataTransfer);
  };

  private _handleDragOver = (event) =>
  {
    event.preventDefault();
    event.stopPropagation();

    // not necessary, but it's nicer if there's a "copy" indication instead of
    // the default "move"
    event.dataTransfer.dropEffect = "copy";

    this._turnOnDraggingOver();
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    return (
      <div styleName={classNames("DragAndDropFileArea", {"draggingOver": this.state.draggingOver})} onDrop={this._handleDrop} onDragOver={this._handleDragOver} onDragLeave={this._turnOffDraggingOver}>
        <div styleName="supportedFileFormats">
          <div styleName="supportedFileFormatsTitle">SUPPORTED FORMATS:
            {this.props.tooltipHelpContent &&
            <InlineTooltipHelp
              content={this.props.tooltipHelpContent}
              customCssClassButton={styles.tooltipHelpButton}
              customCssClassContent={styles.tooltipHelpContent}
              placement="right-start"
              flipBehavior={["left", "bottom"]}
            />
            }
          </div>
          {this.props.supportedFileFormats.map ((fileFormat: string) =>
          {
            return (
              <div styleName="fileFormatName" key={fileFormat}>*.{fileFormat}</div>
            )
          })}
        </div>
        <div styleName="dragAndDropText">Drag and drop a file here</div>
      </div>
    );
  }
}
