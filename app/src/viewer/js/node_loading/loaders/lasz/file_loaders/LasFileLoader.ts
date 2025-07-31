import {LaszFileLoader, LaszFileLoaderOpts} from "./LaszFileLoader";
import {parseLASHeader} from "../utils/LaszUtils";
import {LasHeaderInfo, LaszLoader_readInfo} from "../types";

////////////////////////////////////////////////////////////////////////////////

/**
 * Loader that is able to read LAS files (parse header, read points, ...).
 */
class LasFileLoader extends LaszFileLoader
{
  /**
   * Counter how many points have been read from the file so far.
   * All these points were not necessarily returned, some of these may have
   * been skipped.
   */
  private _cntPointsReadSoFar = 0;

////////////////////////////////////////////////////////////////////////////////
// --- CONSTRUCTOR ---
////////////////////////////////////////////////////////////////////////////////

  constructor (laszFileLoaderOpts: LaszFileLoaderOpts)
  {
    super (laszFileLoaderOpts);
  }

////////////////////////////////////////////////////////////////////////////////
// --- MEMBER METHODS ---
////////////////////////////////////////////////////////////////////////////////

  open (): Promise<boolean>
  {
    // no need to do anything, resolve right away
    return new Promise ((resolve, reject) =>
    {
      // note: I'm not sure whether the setTimeout with 0 is necessary here,
      // it's the known trick for ensuring that the action happens right away,
      // but after the things that "should happen now"
      setTimeout (() =>
      {
        // not necessary, but we do this so it works same as in laz file loader,
        // i.e. for consistency
        this._isOpen = true;

        resolve();
      }, 0);
    });
  }

  getHeader (): Promise<LasHeaderInfo>
  {
    return new Promise ((resolve, reject) =>
    {
      setTimeout (() =>
      {
        // save header into member variable on each method invocation
        this._header = parseLASHeader (this._laszFileArrayBuffer);

        resolve (this._header);
      }, 0);
    });
  }

  readData (pointsCount, skip): Promise<LaszLoader_readInfo>
  {
    return new Promise ((resolve, reject) =>
    {
      setTimeout (() =>
      {
        const header = this._header;

        ///////////////////////////////////
        // SAFETY CHECKS
        ///////////////////////////////////

        if (!header)
        {
          return reject (new Error ("LAS error: Cannot start reading data until a header request is issued."));
        }

        ///////////////////////////////////
        // CASE: INCLUDE EACH POINT
        ///////////////////////////////////

        if (skip <= 1)
        {
          const start = header.pointsOffset + (this._cntPointsReadSoFar * header.pointsStructSize);

          pointsCount = Math.min (pointsCount, header.pointsCount - this._cntPointsReadSoFar);

          const end = start + pointsCount * header.pointsStructSize;

          this._cntPointsReadSoFar += pointsCount;

          const readDataInfo: LaszLoader_readInfo =
            {
              // we don't skip any points, so we can just copy the entire
              // portion of the LAS file buffer
              buffer: this._laszFileArrayBuffer.slice (start, end),
              pointsCount: pointsCount,
              hasMoreData: (this._cntPointsReadSoFar + pointsCount) < header.pointsCount,
            };

          this._updateHeaderInfoAboutReadPoints (pointsCount);

          resolve (readDataInfo);
        }
        ///////////////////////////////////
        // CASE: INCLUDE EACH SKIP-TH POINT
        ///////////////////////////////////
        else
        {
          // Note: Very similar to code in read method
          // of LAZ worker (LazFileDecompressorWorker.js)

          const pointsToRead = Math.min (pointsCount * skip, header.pointsCount - this._cntPointsReadSoFar);
          const bufferSize = Math.ceil (pointsToRead / skip);

          const pointBufferUint8View = new Uint8Array (bufferSize * header.pointsStructSize);

          let cntPointsRead = 0;
          for (let i = 0; i < pointsToRead; i++)
          {
            if (i % skip === 0)
            {
              const start = header.pointsOffset + this._cntPointsReadSoFar * header.pointsStructSize;
              const curPointViewUint8 = new Uint8Array (this._laszFileArrayBuffer, start, header.pointsStructSize);

              pointBufferUint8View.set (curPointViewUint8, cntPointsRead * header.pointsStructSize);

              cntPointsRead++;
            }

            this._cntPointsReadSoFar++;
          }

          const readDataInfo: LaszLoader_readInfo =
            {
              buffer: pointBufferUint8View.buffer,
              pointsCount: cntPointsRead,
              hasMoreData: this._cntPointsReadSoFar < header.pointsCount,
            };

          this._updateHeaderInfoAboutReadPoints (cntPointsRead);

          resolve (readDataInfo);
        }
      }, 0);

    });
  }

  close (): Promise<boolean>
  {
    return new Promise ((resolve, reject) =>
    {
      this._laszFileArrayBuffer = null;

      setTimeout (() =>
      {
        // (again, this is mainly for consistency)
        this._isOpen = false;

        resolve();
      }, 0);
    });
  }
}

////////////////////////////////////////////////////////////////////////////////

export {LasFileLoader};
