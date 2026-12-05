// nybatch.js — a CityBatch cut into districts.
// One CityBatch makes one mesh per material for everything put into it. For things spread over the whole
// city (every lamp post, every girder of the elevated) that mesh is as big as the city, so it is drawn
// whole whichever way you look, and again for each shadow map. This hands each piece to the batch of the
// district it stands in, so the renderer can leave out the districts that are behind you.
// Same calls as CityBatch: box(kind, w, h, d, x, y, z, opts), geo(kind, geometry, x, y, z, opts), build().
import * as THREE from 'three';
import { CityBatch } from './gfx/city.js';

export class DistrictBatch {
  constructor(size = 130) { this.size = size; this.map = new Map(); }
  at(x, z) {
    const k = Math.floor(x / this.size) + ':' + Math.floor(z / this.size);
    let b = this.map.get(k);
    if (!b) this.map.set(k, b = new CityBatch());
    return b;
  }
  box(kind, w, h, d, x, y, z, o) { return this.at(x, z).box(kind, w, h, d, x, y, z, o); }
  geo(kind, g, x, y, z, o) { return this.at(x, z).geo(kind, g, x, y, z, o); }
  build() {
    const grp = new THREE.Group();
    for (const b of this.map.values()) for (const m of [...b.build().children]) grp.add(m);
    return grp;
  }
}
