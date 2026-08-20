////////////////////////////////////////////////////////////////////////////////
// [smrceant]
////////////////////////////////////////////////////////////////////////////////

// Line2.js and all js files in this directory (LineSegments2.js etc.) implement
// "fat line" functionality, i.e. lines with arbitrary width, which isn't
// possible in native WebGL. However, as of 06/2018 (three.js r93), Line2 and
// friends aren't yet in the three.js core, they're included just as examples.
// This file (along with other friend files) are directly copied from
// node_modules/three/examples/js/lines/, and were modified only a little so
// we can use the functionality. Namely, we had to add some imports and exports
// to each, and intercept calls to Line2 (see the bottom of this file and also
// FatLineManager.js, which is the only file created by us in this folder).
// No functions or code of "fat line" js files was changed! We only made little
// additions. Thus, it should be easy to update the code if newer version shows
// up.

// Example how to instantiate:

// const fatLineMaterial = new THREE.LineMaterial({
//   color: 0xff0000,
//   linewidth: 2,
// });
//
// const someBufferGeometry = ... get from somewhere ...;
//
// // it's necessary to use .setPositions(), it accepts flat array of vertices,
// // i.e. [x0, y0, z0, x1, y1, z1]; we can pull such array e.g. from buffer geometry
// // of some line if we have it, like below
// var fatLine = new THREE.Line2 (
//   new THREE.LineGeometry().setPositions (someBufferGeometry.attributes.position.array),
//   fatLineMaterial);
//
// scene.add (fatLine);
//
// ---
// UPDATE: We adjusted imports/exports, so now all those line classes etc. (not just
// in this file) must be imported and used directly from our files, i.e.
// like `new LineMaterial()`, not like `new THREE.LineMaterial()`
// ---
//
// By the way, clipping of lines by three.js clipping planes is off as default.
// To turn it on, set .clipping = true to LineMaterial instance.

////////////////////////////////////////////////////////////////////////////////

import {LineSegments2} from "./LineSegments2";
import {FatLineManager} from "./FatLineManager";
import {LineGeometry} from "./LineGeometry";
import {LineMaterial} from "./LineMaterial";
import {Color, Vector2} from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * @author WestLangley / http://github.com/WestLangley
 *
 */
// [smrceant]
const Line2 = function ( geometry, material ) {

	LineSegments2.call( this );

	this.type = 'Line2';

	this.geometry = geometry !== undefined ? geometry : new LineGeometry();
	//this.material = material !== undefined ? material : new THREE.LineMaterial( { color: Math.random() * 0xffffff } );
	// [smrceant]
  this.material = material !== undefined ? material : new LineMaterial( { color: new Color(0xffffff) } );

};

Line2.prototype = Object.assign( Object.create( LineSegments2.prototype ), {

	constructor: Line2,

	isLine2: true,

	copy: function ( source ) {

		// todo

		return this;

	}

} );

////////////////////////////////////////////////////////////////////////////////
// [smrceant]

// not sure if we'll ever use this, but can be useful if we decide to use fat
// lines e.g. for line segment glyphs in graphs
Line2.prototype.__deleteLine = function ()
{
  FatLineManager.removeFatLine(this);
};

// we need to intercept calls to new THREE.Line2() so we can pass the correct
// renderer resolution into the THREE.Line2() constructor and to save the
// line into fat line manager. We could have modified the THREE.Line2 constructor,
// but this is cleaner.
// UPDATE: This is probably no longer needed since we adjusted imports/exports
// so that they don't attach to `THREE`, but leaving it there - we don't want to
// mess with things which are working...
const Line2_proxy = new Proxy (Line2,
	{
    construct(target, args)
		{
			const line2 = new target(...args);

			if (!line2.material.resolution)
			{
        line2.material.resolution = new Vector2();
			}

			line2.material.resolution.copy (FatLineManager.getCurrentResolution());

      FatLineManager.addFatLine (line2);

      //console.log("line2: ", line2);

      return line2;
    }
	});

export {Line2_proxy as Line2};
