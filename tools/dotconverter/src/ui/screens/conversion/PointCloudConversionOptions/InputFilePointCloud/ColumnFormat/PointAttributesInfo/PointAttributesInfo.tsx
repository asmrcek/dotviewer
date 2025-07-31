import React, {Component} from "react";
import ReactDOM from "react-dom";
import classNames from "classnames";

import {
  pointAttributesDefinitions} from "../constants";
import {PointAttributesValidationStatus} from "../types";

import styles from "./PointAttributesInfo.module.scss";

////////////////////////////////////////////////////////////////////////////////

type PointAttributesInfoProps =
  {
    pointAttributesStatus: PointAttributesValidationStatus,
  };

/**
 * Component that parses column format and displays information about point
 * attributes in it (i.e. which attributes will be present in the point cloud,
 * which attributes were specified wrongly in the format etc.).
 */
export class PointAttributesInfo extends Component<PointAttributesInfoProps, {}>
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
  // RENDER
  //////////////////////////////////////////////////////////////////////////////

  render()
  {
    const pointAttributesStatus = this.props.pointAttributesStatus;

    if (!pointAttributesStatus)
    {
      return null;
    }

    return (
      <div className={styles.table}>

        <div className={styles.header}>
          <div className={styles.row}>
            <div className={styles.cell}>Attribute</div>
            <div className={styles.cell}>Fields in format</div>
            <div className={styles.cell}>Status</div>
            <div className={styles.cell}>Info</div>
          </div>
        </div>

        <div className={styles.body}>
          {Object.keys (pointAttributesStatus).map ((pointAttributeName: string) =>
          {
            const pointAttributeDefinition = pointAttributesDefinitions[pointAttributeName];

            const pointAttributeStatus = pointAttributesStatus[pointAttributeName];

            let attributeStyle: string;

            let statusIcon: string;
            if (pointAttributeStatus.isValid)
            {
              if (pointAttributeStatus.isPresent)
              {
                statusIcon = "✓";
                attributeStyle = styles.attributePresentStyle;
              }
              else
              {
                statusIcon = "—";
                attributeStyle = styles.attributeNotPresentStyle;
              }
            }
            else
            {
              statusIcon = "✖";
              attributeStyle = styles.attributeInvalidStyle;
            }

            return (
              <div className={styles.row} key={pointAttributeName}>
                <div
                  className={classNames (styles.attributeName, styles.cell)}>{pointAttributeName}</div>
                <div
                  className={classNames (styles.attributeFields, styles.cell)}>{pointAttributeDefinition.letters.join (", ")}</div>
                <div
                  className={classNames (styles.attributeStatusIcon, styles.cell, attributeStyle)}>{statusIcon}</div>
                <div
                  className={classNames (styles.attributeStatusMessage, styles.cell, attributeStyle)}>{pointAttributesStatus[pointAttributeName].infoMessage}</div>
              </div>
            );
          })}
          <div className={styles.row}>
            <div className={classNames (styles.attributeName, styles.cell)}>(none)</div>
            <div className={classNames (styles.attributeFields, styles.cell)}>s</div>
            <div className={classNames (styles.attributeStatusIcon, styles.cell)}></div>
            <div className={classNames (styles.attributeStatusMessage, styles.cell)}>Use this field to skip each unused column in format.</div>
          </div>
        </div>

      </div>
    );
  }
}
