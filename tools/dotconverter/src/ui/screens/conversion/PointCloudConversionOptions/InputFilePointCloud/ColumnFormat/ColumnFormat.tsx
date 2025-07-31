import React, {Component, RefObject} from "react";

import {
  TextInput,
  TextInputProps,
  TextInputPurpose
} from "../../../../../components/TextInput/TextInput";
import {SubSection} from "../../../../../components/SubSection/SubSection";
import {PointAttributesInfo} from "./PointAttributesInfo/PointAttributesInfo";
import update from "immutability-helper";
import {
  PointAttributeDefinition,
  PointAttributesValidationStatus,
  PointAttributeValidationStatus
} from "./types";
import {
  allowedFieldsInColumnFormatSet,
  pointAttributesDefinitions
} from "./constants";
import {
  ensureUniqueElementsInArray,
  formatStringArrayForPrint
} from "../../../../../../other/utils/utils";
import {columnFormatSelector} from "../../ducks/selectors";
import {changeColumnFormat} from "../../ducks/actions";
import {changePointCloudInputsValid} from "../../../ValidInputs/ducks/actions";

////////////////////////////////////////////////////////////////////////////////

type ColumnFormatProps =
  {
    columnFormat: ReturnType<typeof columnFormatSelector>,

    changeColumnFormat: typeof changeColumnFormat,
    changePointCloudInputsValid: typeof changePointCloudInputsValid,
  };

type ColumnFormatState =
  {
    pointAttributesStatus: PointAttributesValidationStatus,
  };

/**
 * Component used for specifying so-called column format of a point cloud file
 * (which is in plain text format).
 * The column format tells us about how information in the point cloud file is
 * stored, i.e. that the first three columns represent position and so on.
 *
 * The component also displays information about validity of specified
 * format (actually handled by PointAttributesInfo component) - for example,
 * the color attribute has 3 fields (r, g, b), so if the user specifies only
 * one or two of them, the format is invalid etc.
 */
export class ColumnFormat extends Component<ColumnFormatProps, ColumnFormatState>
{
  private readonly _columnFormatTextInputRef: RefObject<TextInput> = React.createRef();

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);
  }

  state: ColumnFormatState =
    {
      pointAttributesStatus: null,
    };

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // VALIDATION
  //////////////////////////////////////////////////////////////////////////////

  /**
   * Ensures that specified column format is valid and returns an object which
   * contains information about the validity, as well as info messages (which
   * contain error info if some attribute isn't specified as it should be, e.g.
   * some of its field/s is missing).
   */
  validateAttributes: TextInputProps["validateInput"] = (columnFormat: string) =>
  {
    ///////////////////////////////////////////////////////
    // VALIDATE FIELDS
    ///////////////////////////////////////////////////////

    const pointAttributesStatus: PointAttributesValidationStatus = {};

    Object.keys (pointAttributesDefinitions).forEach ((pointAttributeName: string) =>
    {
      //////////////////////////////////////////
      // INIT STATUS OBJECT
      //////////////////////////////////////////

      const pointAttributeDefinition: PointAttributeDefinition = pointAttributesDefinitions[pointAttributeName];

      const pointAttributeStatus: PointAttributeValidationStatus =
        {
          missingLetters : [],
          multipleLetters: [],
          isValid        : true,
        };

      pointAttributesStatus[pointAttributeName] = pointAttributeStatus;

      //////////////////////////////////////////
      // RESOLVE ATTRIBUTE STATUS
      //////////////////////////////////////////

      pointAttributeDefinition.letters.forEach ((pointAttributeLetter: string) =>
      {
        const numberOfLetterOccurrences: RegExpMatchArray = columnFormat.match (new RegExp (pointAttributeLetter, "g"));

        if (!numberOfLetterOccurrences)
        {
          pointAttributeStatus.missingLetters.push (pointAttributeLetter);
        }
        else if (numberOfLetterOccurrences.length !== 1)
        {
          pointAttributeStatus.multipleLetters.push (pointAttributeLetter);
        }
      });

      // if all letters are missing, then attribute isn't present
      if ((pointAttributeStatus.missingLetters.length === pointAttributeDefinition.letters.length))
      {
        pointAttributeStatus.isPresent = false;
      }
      else
      {
        pointAttributeStatus.isPresent = true;
      }

      //////////////////////////////////////////
      // CREATE INFO MESSAGE
      //////////////////////////////////////////

      if (pointAttributeStatus.isPresent)
      {
        // all letters (fields) of attribute specified in a right way, okay
        if ((pointAttributeStatus.missingLetters.length === 0) && (pointAttributeStatus.multipleLetters.length === 0))
        {
          pointAttributeStatus.infoMessage = `Attribute will be present in the converted point cloud.`;
        }
        // some or all fields not specified, not good
        else
        {
          // combine missing and multiple letters into a single array,
          // and throw out duplicates
          const missingOrMultipleLetters: string[] = ensureUniqueElementsInArray ([...pointAttributeStatus.missingLetters, ...pointAttributeStatus.multipleLetters]);

          pointAttributeStatus.infoMessage = `Invalid specification. One or more of the following fields are either missing or specified multiple times: ${formatStringArrayForPrint(missingOrMultipleLetters)}. Ensure each field is specified exactly once in format.`;
          pointAttributeStatus.isValid = false;
        }
      }
      else
      {
        if (pointAttributeDefinition.required)
        {
          pointAttributeStatus.infoMessage = `Attribute is required, but it's fields aren't specified in column format. Please include ${formatStringArrayForPrint(pointAttributeDefinition.letters)} letters in format.`;
          pointAttributeStatus.isValid = false;
        }
        else
        {
          pointAttributeStatus.infoMessage = `Attribute won't be present in the converted point cloud.`;
        }
      }
    });

    // update internal state
    this.setState (prevState =>
    {
      return update (prevState,
        {
          pointAttributesStatus:
            {
              $set: pointAttributesStatus,
            }
        });
    });

    ///////////////////////////////////////////////////////
    // CHECK FORMAT CONTAINS ONLY ALLOWED FIELDS (LETTERS)
    ///////////////////////////////////////////////////////

    const invalidFieldsInColumnFormat: string[] = columnFormat.split("").filter (field =>
    {
      return !allowedFieldsInColumnFormatSet.has (field);
    });

    const formatContainsOnlyAllowedAttributes = (invalidFieldsInColumnFormat.length === 0);

    ///////////////////////////////////////////////////////
    // RESULTS
    ///////////////////////////////////////////////////////

    let isValid: boolean;
    let errorMessage: string;

    // we can display only one error, so if format contains invalid fields, we
    // display that
    if (!formatContainsOnlyAllowedAttributes)
    {
      isValid = false;
      errorMessage = `Column format is invalid - it contains the following unknown fields (letters): ${formatStringArrayForPrint(ensureUniqueElementsInArray(invalidFieldsInColumnFormat))}. Please remove them from the format.`;
    }
    else
    {
      // format contains only valid fields, so check further if entered fields
      // actually form valid column format
      const allValid: boolean = Object.values (pointAttributesStatus).every ((pointAttributeStatus: PointAttributeValidationStatus) => pointAttributeStatus.isValid);

      // some attribute in column format is fucked up
      if (!allValid)
      {
        isValid = false;
        errorMessage = "Column format is invalid. Please see the info table below for errors and how to fix them.";
      }
      // everything ok!
      else
      {
        isValid = true;
      }
    }

    return {
      isValid: isValid,
      errorMessage: errorMessage,
      callback: () =>
      {
        this.props.changePointCloudInputsValid (isValid);
      },
    };
  };

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleColumnFormatChange: TextInputProps["handleChange"] = (newValue: string) =>
  {
    this.props.changeColumnFormat (newValue);
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    return (
      <SubSection title="Column format of input file">
        <TextInput value={this.props.columnFormat}
                   ref={this._columnFormatTextInputRef}
                   handleChange={this.handleColumnFormatChange}
                   validateInput={this.validateAttributes}
                   inputPurpose={TextInputPurpose.COLUMN_FORMAT}/>
        <PointAttributesInfo
          pointAttributesStatus={this.state.pointAttributesStatus}/>
      </SubSection>
    );
  }
}
