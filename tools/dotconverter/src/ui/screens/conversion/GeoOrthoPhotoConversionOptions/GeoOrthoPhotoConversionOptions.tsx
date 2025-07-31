// geotiff gives us problems during compilation, dunno why.
// Since the functionality was experimental anyway, the whole file is commented out.

// import React, {ChangeEvent, Component, RefObject} from "react";
//
// import {bindActionCreators, Dispatch} from "redux";
// import {connect} from "react-redux";
//
// import {withTranslation, WithTranslation} from "react-i18next";
//
// import {
//   DotconverterState, GeoOrthoPhotoPixelSizeSource
// } from "../../../store/state/types";
//
// import {Section} from "../../../components/Section/Section";
// import {SubSection} from "../../../components/SubSection/SubSection";
// import {
//   InputFile,
//   InputFileInterface
// } from "../../../components/InputFile/InputFile";
// import {
//   electronIpcDialogs, supportedGeoOrthoPhotoFormats, TIFF_WORLD_FILE_EXTENSION
// } from "../../../../other/constants";
// import {
//   inputFileGeoOrthoPhotoSelector,
//   pixelSizeGeoOrthoPhotoSelector
// } from "./ducks/selectors";
// import {
//   changeInputFileGeoOrthoPhoto,
//   changePixelSizeGeoOrthoPhoto
// } from "./ducks/actions";
// import {changeGeoOrthoPhotoInputsValid} from "../ValidInputs/ducks/actions";
// import {
//   TextInput,
//   TextInputPurpose
// } from "../../../components/TextInput/TextInput";
// import {MAX_USER_INPUT_TEXT_NAMES_CHARS} from "../../../main/constants";
// import {PixelSize, readPixelSizeFromTfw} from "./PixelSize/PixelSize";
// import {
//   geoOrthoPhotoPixelSizeSourceSelector,
//   geoOrthoPhotoUsedTiffWorldFileSelector
// } from "../../../store/uncategorized/NonPersistentData/ducks/selectors";
// import {
//   changeGeoOrthoPhotoPixelSizeSource,
//   changeGeoOrthoPhotoUsedTiffWorldFile
// } from "../../../store/uncategorized/NonPersistentData/ducks/actions";
//
// import path from "path";
// import fse from "fs-extra";
//
// // yes, we have to do the import like this...
// import GeoTIFF, {fromFile, GeoTIFFImage} from "geotiff/dist/geotiff.js";
// //import GeoTIFF, {fromFile, GeoTIFFImage} from "geotiff/dist/geotiff.bundle";
//
// import {toast} from "react-toastify";
//
// ////////////////////////////////////////////////////////////////////////////////
//
// type OwnProps =
//   {
//
//   };
//
// type AdditionalProps = Partial<WithTranslation>;
//
// const nonInstanceInfo =
//   {
//     inputGeoOrthoPhotoFilesThatContainPixelSize: new Set<string>(),
//   };
//
// /**
//  * Represents section with conversion options for a geo-orthophoto.
//  */
// class GeoOrthoPhotoConversionOptions extends Component<Props, {}>
// {
//   private readonly _inputTiffFileRef : RefObject<InputFileInterface> = React.createRef();
//
// ////////////////////////////////////////////////////////////////////////////////
// // --- CONSTRUCTOR ---
// ////////////////////////////////////////////////////////////////////////////////
//
//   constructor (props)
//   {
//     super (props);
//   }
//
// ////////////////////////////////////////////////////////////////////////////////
// // --- MEMBER METHODS ---
// ////////////////////////////////////////////////////////////////////////////////
//
//   async componentDidUpdate(prevProps: Props)
//   {
//     // //if (prevProps.inputFileGeoOrthoPhoto !==)
//     //
//     // console.log("this._inputTiffFileRef.current: ", this._inputTiffFileRef.current, "is valid: ", this._inputTiffFileRef.current.isValid());
//     //
//     // // try reading the size only if selected input TIFF file path is valid
//     // // (this is important, since user may easily have inputted invalid path to
//     // // a TIFF)
//     // if (this._inputTiffFileRef.current && this._inputTiffFileRef.current.isValid())
//     // {
//     //   console.log("WILL _tryReadPixelSizeAfterTiffFileIsSelectedByUser()");
//     //
//     //   await this._tryReadPixelSizeAfterTiffFileIsSelectedByUser (this.props.inputFileGeoOrthoPhoto);
//     // }
//   }
//
//   private _changeInputFileGeoOrthoPhoto = async (newValue: string, isValid: boolean) =>
//   {
//     this.props.changeInputFileGeoOrthoPhoto (newValue);
//
//     if (isValid)
//     {
//       await this._tryReadPixelSizeAfterTiffFileIsSelectedByUser (newValue);
//     }
//   };
//
//   private async _tryReadPixelSizeAfterTiffFileIsSelectedByUser (tiffFilepath: string)
//   {
//     console.log("_tryReadPixelSizeAfterTiffFileIsSelectedByUser()");
//
//     let tiffFile: GeoTIFF;
//     try
//     {
//       tiffFile = await fromFile (tiffFilepath);
//     }
//     catch (err)
//     {
//       console.error(`Cannot read pixel size - failed to read GeoTIFF at '${tiffFile}'.`);
//
//       return;
//     }
//
//     console.log("TIFF FILE: ", tiffFile);
//
//     const pixelSizeFromTiff = await getPixelSizeFromTiff (tiffFile, tiffFilepath);
//     if (pixelSizeFromTiff)
//     {
//       nonInstanceInfo.inputGeoOrthoPhotoFilesThatContainPixelSize.add (tiffFilepath);
//
//       this.props.changePixelSizeGeoOrthoPhoto (pixelSizeFromTiff);
//       this.props.changeGeoOrthoPhotoPixelSizeSource (GeoOrthoPhotoPixelSizeSource.FROM_INPUT_FILE);
//
//       console.log(">>>>>> pixelSizeFromTiff: ", pixelSizeFromTiff);
//
//       return;
//     }
//
//
//     const tiffWorldFilePath = searchForAccompanyingTiffWorldFile (tiffFilepath);
//     if (tiffWorldFilePath)
//     {
//       const pixelSizeFromTiffWorldFile = readPixelSizeFromTfw (tiffWorldFilePath);
//       if (pixelSizeFromTiffWorldFile)
//       {
//         this.props.changePixelSizeGeoOrthoPhoto (pixelSizeFromTiffWorldFile);
//         this.props.changeGeoOrthoPhotoPixelSizeSource (GeoOrthoPhotoPixelSizeSource.FROM_TIFF_WORLD_FILE);
//         this.props.changeGeoOrthoPhotoUsedTiffWorldFile (tiffWorldFilePath);
//
//         console.log(">>>>>> pixelSizeFromTiffWorldFile: ", pixelSizeFromTiffWorldFile);
//
//         return;
//       }
//
//       // else: gtiff don't have pixel size, tfw parsing failed. We won't say that
//       // tfw parsing failed, it may confuse user.
//     }
//
//     toast.warn (`Cannot obtain pixel size from TIFF image. You need to set it manually or select a TIFF World File to set it from.`);
//   }
//
//   //////////////////////////////////////////////////////////////////////////////
//   // RENDER
//   //////////////////////////////////////////////////////////////////////////////
//
//   _changePixelSize (pixelSize: [number,number])
//   {
//     if (this.props.pixelSizeSource !== GeoOrthoPhotoPixelSizeSource.MANUAL_INPUT)
//     {
//       this.props.changeGeoOrthoPhotoPixelSizeSource (GeoOrthoPhotoPixelSizeSource.MANUAL_INPUT);
//     }
//
//     this.props.changePixelSizeGeoOrthoPhoto (pixelSize);
//   }
//
//   render()
//   {
//     const {t} = this.props;
//
//     const inputFileGeoOrthoPhotoContainsPixelSize: boolean = nonInstanceInfo.inputGeoOrthoPhotoFilesThatContainPixelSize.has (this.props.inputFileGeoOrthoPhoto);
//
//     return (
//       <Section sectionTitle="Geo-orthophoto conversion">
//         <SubSection title="Input file">
//           <InputFile
//             ref={this._inputTiffFileRef}
//             inputFile={this.props.inputFileGeoOrthoPhoto}
//             changeInputFile={this._changeInputFileGeoOrthoPhoto}
//             changeInputsValid={this.props.changeGeoOrthoPhotoInputsValid}
//             electronIpcDialogForSelectingFileFromDisk={electronIpcDialogs.OPEN_GEO_ORTOPHOTO_FILE_DIALOG}
//             supportedFileFormats={supportedGeoOrthoPhotoFormats}
//             dragAndDropTooltipContent={t("common:tooltips.dragAndDropGeoOrthoPhoto")}
//           />
//         </SubSection>
//
//         <PixelSize
//           pixelSize={this.props.pixelSizeGeoOrthoPhoto}
//           changePixelSize={this.props.changePixelSizeGeoOrthoPhoto}
//           changeInputsValid={this.props.changeGeoOrthoPhotoInputsValid}
//           pixelSizeSource={this.props.pixelSizeSource}
//           changeGeoOrthoPhotoPixelSizeSource={this.props.changeGeoOrthoPhotoPixelSizeSource}
//           usedTiffWorldFile={this.props.usedTiffWorldFile}
//           changeGeoOrthoPhotoUsedTiffWorldFile={this.props.changeGeoOrthoPhotoUsedTiffWorldFile}
//           inputFileGeoOrthoPhotoContainsPixelSize={inputFileGeoOrthoPhotoContainsPixelSize}
//           inputFileGeoOrthoPhoto={this.props.inputFileGeoOrthoPhoto}
//         />
//       </Section>
//     );
//   }
// }
//
// ////////////////////////////////////////////////////////////////////////////////
//
// /**
//  * Searches directory with the given TIFF file for its
//  * accompanying TIFF World File, e.g. if the given TIFF file path is
//  * "C:/job/map.tif", we'll search for "C:/job/map.tfw".
//  *
//  * @param   tiffFilepath    path to a TIFF file for which we want to find its accompanying TIFF World File
//  * @returns                 path to an accompanying TIFF World File (named same as TIFF file), or nothing if not found
//  */
// function searchForAccompanyingTiffWorldFile (tiffFilepath: string)
// {
//   let tfwFilepath: string;
//
//   // "tif" or "tiff" usually
//   const tiffExtname = path.extname (tiffFilepath);
//
//   // e.g. for "C:/job/map.tif" -> "C:/job/map.tfw"
//   const tfwInSameDirSameNamePath = path.join (path.dirname(tiffFilepath), path.basename(tiffFilepath, tiffExtname) + `.${TIFF_WORLD_FILE_EXTENSION}`);
//
//   console.log("tiffExtname: ", tiffExtname);
//   console.log("tfwInSameDirSameNamePath: ", tfwInSameDirSameNamePath);
//
//   if (fse.pathExistsSync (tfwInSameDirSameNamePath))
//   {
//     tfwFilepath = tfwInSameDirSameNamePath;
//   }
//
//   console.log(">>>>>> tfwFilepath: ", tfwFilepath);
//
//   // else
//   // {
//   //   if (there is exactly one tfw file in dir, albeit named differently)
//   //   {
//   //     tfwFilepath = that file;
//   //   }
//   // }
//
//   return tfwFilepath;
// }
//
// async function getPixelSizeFromTiff (tiffFile: GeoTIFF, tiffFilepath?: string): Promise<[number,number]>
// {
//   // https://geotiffjs.github.io/geotiff.js/GeoTIFFImage.html
//   const image1: GeoTIFFImage = await tiffFile.getImage();
//
//   try
//   {
//     // pixel size X is at [0], Y at [1]
//     const pixelSizeFromTiff: [number,number,number] = image1.getResolution();
//
//     return [pixelSizeFromTiff[0], pixelSizeFromTiff[1]];
//   }
//   catch (err)
//   {
//     // If the function throw an error, it means that the TIFF image doesn't
//     // have pixel size info in it (either it's just not there, or the TIFF image
//     // is actually not a GeoTIFF, but only a regular TIFF).
//
//     if (tiffFilepath)
//     {
//       console.error(`TIFF image at '${tiffFilepath}' doesn't contain pixel size.`);
//     }
//     else
//     {
//       console.error(`TIFF image doesn't contain pixel size.`);
//     }
//
//     return null;
//   }
// }
//
// ////////////////////////////////////////////////////////////////////////////////
//
// interface StateFromProps
// {
//   inputFileGeoOrthoPhoto: ReturnType<typeof inputFileGeoOrthoPhotoSelector>,
//   pixelSizeGeoOrthoPhoto: ReturnType<typeof pixelSizeGeoOrthoPhotoSelector>,
//   pixelSizeSource: ReturnType<typeof geoOrthoPhotoPixelSizeSourceSelector>,
//   usedTiffWorldFile: ReturnType<typeof geoOrthoPhotoUsedTiffWorldFileSelector>,
// }
//
// function mapStateToProps (state: DotconverterState): StateFromProps
// {
//   return {
//     inputFileGeoOrthoPhoto: inputFileGeoOrthoPhotoSelector (state),
//     pixelSizeGeoOrthoPhoto: pixelSizeGeoOrthoPhotoSelector (state),
//     pixelSizeSource: geoOrthoPhotoPixelSizeSourceSelector (state),
//     usedTiffWorldFile: geoOrthoPhotoUsedTiffWorldFileSelector (state),
//   };
// }
//
// interface DispatchFromProps
// {
//   changeInputFileGeoOrthoPhoto: typeof changeInputFileGeoOrthoPhoto,
//   changePixelSizeGeoOrthoPhoto: typeof changePixelSizeGeoOrthoPhoto,
//
//   changeGeoOrthoPhotoInputsValid: typeof changeGeoOrthoPhotoInputsValid,
//   changeGeoOrthoPhotoPixelSizeSource: typeof changeGeoOrthoPhotoPixelSizeSource,
//   changeGeoOrthoPhotoUsedTiffWorldFile: typeof changeGeoOrthoPhotoUsedTiffWorldFile,
// }
//
// function mapDispatchToProps (dispatch: Dispatch): DispatchFromProps
// {
//   return bindActionCreators (
//     {
//       changeInputFileGeoOrthoPhoto,
//       changePixelSizeGeoOrthoPhoto,
//       changeGeoOrthoPhotoInputsValid,
//       changeGeoOrthoPhotoPixelSizeSource,
//       changeGeoOrthoPhotoUsedTiffWorldFile,
//     }, dispatch);
// }
//
// type Props = StateFromProps & DispatchFromProps & AdditionalProps & OwnProps;
//
// ////////////////////////////////////////////////////////////////////////////////
//
// const GeoOrthoPhotoConversionOptionsContainer = connect(mapStateToProps, mapDispatchToProps)(GeoOrthoPhotoConversionOptions);
//
// // @ts-ignore
// const GeoOrthoPhotoConversionOptionsWithTranslation = withTranslation (null, {withRef: true})(GeoOrthoPhotoConversionOptionsContainer);
//
// export {GeoOrthoPhotoConversionOptionsWithTranslation as GeoOrthoPhotoConversionOptions};
