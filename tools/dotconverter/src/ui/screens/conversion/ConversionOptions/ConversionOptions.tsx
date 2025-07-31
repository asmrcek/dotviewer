import React, {ChangeEvent, Component} from "react";
import ReactDOM from "react-dom";

import {bindActionCreators, Dispatch} from "redux";
import {connect} from "react-redux";

import {
  ConversionResultTypes,
  ConversionTypes,
  DotconverterState
} from "../../../store/state/types";
import {changeConversionType} from "./ducks/actions";
import {changeConversionResultType} from "./ducks/actions";
import {
  conversionResultTypeSelector,
  conversionTypeSelector
} from "./ducks/selectors";

import {SelectInput} from "../../../components/SelectInput/SelectInput";

import styles from "./ConversionOptions.module.scss";
import {Section} from "../../../components/Section/Section";

////////////////////////////////////////////////////////////////////////////////

type OwnProps =
  {
    // possibly some other props not related to redux state
  };

/**
 * Represents section with general conversion options, i.e. settings about
 * type of the conversion (CAD, point cloud, or both) and "mode" - whether the
 * output of the conversion is just converted stuff (CAD / point cloud), or
 * standalone web application wired to display converted stuff.
 */
class ConversionOptions extends Component<Props, {}>
{

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (props)
  {
    super (props);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  //////////////////////////////////////////////////////////////////////////////
  // EVENTS
  //////////////////////////////////////////////////////////////////////////////

  handleConversionTypeChange = (event: ChangeEvent<HTMLSelectElement>) =>
  {
    const curValue = event.target.value as ConversionTypesInUi;

    const curValueForState = getConversionTypeInStateForConversionTypeInUi (curValue);

    this.props.changeConversionType (curValueForState);
  };

  handleConversionResultTypeChange = (event: ChangeEvent<HTMLSelectElement>) =>
  {
    const curValue = event.target.value;

    this.props.changeConversionResultType (curValue as ConversionResultTypes);
  };

  //////////////////////////////////////////////////////////////////////////////
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const conversionTypesSelection = (
      <SelectInput value={getConversionTypeInUiForConversionTypeInState(this.props.conversionType)}
                   onChange={this.handleConversionTypeChange}
                   options={
                     {
                       [ConversionTypesInUi.POINTCLOUD_UITYPE]        : "Point cloud",

                       // (turn off, it's experimental)
                       //[ConversionTypesInUi.CAD_UITYPE]               : "CAD",
                       //[ConversionTypesInUi.POINTCLOUD_AND_CAD_UITYPE]: "Point cloud + CAD",
                       //[ConversionTypesInUi.GEO_ORTHO_PHOTO_UITYPE]   : "Geo-orthophoto",
                     }
                   }/>
    );

    return (
      <Section sectionTitle="Conversion options">
        <div className={styles.Options}>
          <div className={styles.table}>
            <div className={styles.body}>
              <div className={styles.row}>
                <div className={styles.cell}>Conversion type</div>
                <div className={styles.cell}>
                  {conversionTypesSelection}
                </div>
              </div>
              <div className={styles.row}>
                <div className={styles.cell}>Conversion result</div>
                <div className={styles.cell}>
                  <SelectInput value={this.props.conversionResultType}
                               onChange={this.handleConversionResultTypeChange}
                               options={
                                 {
                                   [ConversionResultTypes.STANDALONE_APP] : "Standalone application (EXE)",
                                   [ConversionResultTypes.WEB_APP] : "Web application (HTML)",
                                   [ConversionResultTypes.CONVERSION_ONLY]: "Conversion only",
                                 }
                               }/>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Section>
    );
  }
}

////////////////////////////////////////////////////////////////////////////////

/**
 * Application can convert several "types" at once. Ideally we would just list
 * all those types along witch a checkbox/toggler for including it in
 * the conversion, however, some combinations "doesn't make sense", or more
 * specifically, we don't want to allow some combinations (e.g. we don't want
 * to allow combination of point cloud and orthophoto conversion).
 *
 * So that's why this enum exists. Each enum represent one exact combination
 * of types for the conversion (most often it's actually not a combination).
 *
 * Mapping between this object (conversion types in UI) and conversion types
 * in state is carried out by special functions.
 *
 * @see getConversionTypeInUiForConversionTypeInState
 * @see getConversionTypeInStateForConversionTypeInUi
 * @see ConversionTypes
 */
export enum ConversionTypesInUi
{
  /**
   * Option for converting a point cloud.
   */
  POINTCLOUD_UITYPE = "POINTCLOUD_UITYPE",

  /**
   * Option for converting a CAD.
   */
  CAD_UITYPE = "CAD_UITYPE",

  /**
   * Option for converting a point cloud and a CAD (in the same model).
   */
  POINTCLOUD_AND_CAD_UITYPE = "POINTCLOUD_AND_CAD_UITYPE",

  /**
   * Option for converting geo-tagged orthographic photo.
   */
  GEO_ORTHO_PHOTO_UITYPE = "GEO_ORTHO_PHOTO_UITYPE",
}

export function getConversionTypeInUiForConversionTypeInState (conversionType: StateFromProps["conversionType"]): ConversionTypesInUi
{
  if (conversionType[ConversionTypes.POINTCLOUD] && conversionType[ConversionTypes.CAD])
  {
    return ConversionTypesInUi.POINTCLOUD_AND_CAD_UITYPE;
  }

  if (conversionType[ConversionTypes.POINTCLOUD])
  {
    return ConversionTypesInUi.POINTCLOUD_UITYPE;
  }

  if (conversionType[ConversionTypes.CAD])
  {
    return ConversionTypesInUi.CAD_UITYPE;
  }

  if (conversionType[ConversionTypes.GEO_ORTHO_PHOTO])
  {
    return ConversionTypesInUi.GEO_ORTHO_PHOTO_UITYPE;
  }

  // this should never happen, but you'll never know...
  console.error(`Cannot map conversion type to ui type, assuming point cloud.`);
  return ConversionTypesInUi.POINTCLOUD_UITYPE;
}

function getConversionTypeInStateForConversionTypeInUi (conversionTypeUi: ConversionTypesInUi): StateFromProps["conversionType"]
{
  switch (conversionTypeUi)
  {
    case ConversionTypesInUi.POINTCLOUD_UITYPE:
    {
      return {
        [ConversionTypes.POINTCLOUD]: true,
      };
    }
    break;

    case ConversionTypesInUi.CAD_UITYPE:
    {
      return {
        [ConversionTypes.CAD]: true,
      };
    }
      break;

    case ConversionTypesInUi.POINTCLOUD_AND_CAD_UITYPE:
    {
      return {
        [ConversionTypes.POINTCLOUD]: true,
        [ConversionTypes.CAD]: true,
      };
    }
      break;

    case ConversionTypesInUi.GEO_ORTHO_PHOTO_UITYPE:
    {
      return {
        [ConversionTypes.GEO_ORTHO_PHOTO]: true,
      };
    }
      break;

    default:
    {
      throw new Error(`Unknown conversion ui type.`);
    }
    break;
  }
}

////////////////////////////////////////////////////////////////////////////////

interface StateFromProps
{
  conversionType: ReturnType<typeof conversionTypeSelector>,
  conversionResultType: ReturnType<typeof conversionResultTypeSelector>,
}

function mapStateToProps (state: DotconverterState): StateFromProps
{
  return {
    conversionType      : conversionTypeSelector (state),
    conversionResultType: conversionResultTypeSelector (state),
  };
}

interface DispatchFromProps
{
  changeConversionType: typeof changeConversionType;
  changeConversionResultType: typeof changeConversionResultType;
}

function mapDispatchToProps (dispatch: Dispatch): DispatchFromProps
{
  return bindActionCreators (
    {
      changeConversionType,
      changeConversionResultType,
    }, dispatch);
}

type Props = StateFromProps & DispatchFromProps & OwnProps;

////////////////////////////////////////////////////////////////////////////////

const ConversionOptionsContainer = connect(mapStateToProps, mapDispatchToProps)(ConversionOptions);

export {ConversionOptionsContainer as ConversionOptions};
