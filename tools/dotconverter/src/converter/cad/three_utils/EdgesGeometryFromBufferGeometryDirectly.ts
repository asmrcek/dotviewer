import {BufferGeometry, EdgesGeometry} from "three";

////////////////////////////////////////////////////////////////////////////////

/**
 * Use this to instantiate three.js EdgesGeometry by passing BufferGeometry
 * that already represents EdgesGeometry. Unlike three.js' Edges Geometry, this
 * class DOES NOT generate edges from the passed geometry! The passed geometry
 * already represents the edges!
 *
 * Motivation:
 * The original three.js EdgesGeometry takes buffer geometry and it always
 * generates edges geometry from it (edges geometry is actually a buffer geometry
 * too). However, what if we already have edges
 * geometry (i.e. it's underlying buffer geometry) available and we just need
 * to instantiate EdgesGeometry object with it? That's why this class exists.
 *
 * In practice, we use this class because EdgesGeometry de/serialization doesn't
 * work (as of three.js r101). So upon serialization, we need to serialize it
 * as BufferGeometry (and remember, i.e. by using geometry's .userData, that
 * it's actually an EdgesGeometry), and upon deserialization, we need to
 * convert/instantiate a regular EdgesGeometry from it (that's what this class
 * is for).
 *
 * @param bufferGeometry    geometry representing EdgesGeometry
 */
export function EdgesGeometryFromBufferGeometryDirectly (bufferGeometry: BufferGeometry)
{
  // Note: The code below is simplified version of three.js EdgesGeometry where
  // stuff revolving around edges generation was left out.

  BufferGeometry.call( this );

  // this was added by us: we want the created geometry to have the same UUID,
  // and also the same .userData and .name
  this.uuid = bufferGeometry.uuid;
  this.userData = bufferGeometry.userData;
  this.name = bufferGeometry.name;

  this.type = 'EdgesGeometry';

  // we don't know the threshold angle which was used to generate edges from
  // buffer geometry we received, so write undefined
  this.parameters = {
    thresholdAngle: undefined,
  };

  this.addAttribute( 'position', bufferGeometry.attributes.position);
}

// we want the prototype of our custom class to be same as prototype of EdgesGeometry,
// in other words, we want the instances to be indistinguishable from those
// created by EdgesGeometry
EdgesGeometryFromBufferGeometryDirectly.prototype = Object.create( EdgesGeometry.prototype );

// no need to do this, in the line above, we create the object by using EdgesGeometry
// prototype and it already has EdgesGeometry as constructor
//EdgesGeometryFromBufferGeometryDirectly.prototype.constructor = EdgesGeometry;
