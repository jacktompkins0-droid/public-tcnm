// alpinetram.js — alpine tram from Telluride airport to Aspen, past the private airport.
// 5 trains on the line. Styled like a modern city tram (not LEGO). ~ride between airports.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function tramCar() {
  const m = new THREE.Mesh(mergeParts([
    { geo: B(8, 2.4, 2.2), color: 0xf4f6f8, y: 1.4 },          // body
    { geo: B(7.6, 1.4, 2.0), color: 0x9fd8f0, y: 2.0 },        // windows
    { geo: B(0.8, 0.6, 2.3), color: 0x2a3a5a, y: 0.4, z: 0.9 }, // bogie
    { geo: B(0.8, 0.6, 2.3), color: 0x2a3a5a, y: 0.4, z: -0.9 },
    { geo: B(1.2, 0.3, 0.1), color: 0xf2c12e, y: 2.6, z: 1.1 }, // destination sign
  ]), PART_MAT);
  m.castShadow = true;
  return m;
}

export function buildAlpineTram(scene) {
  // route: Telluride airport -> private airfield -> Aspen
  const points = [
    [-3800, -3000],  // Telluride hub
    [-3000, -2000],  // mid / private airport area
    [-1300, 2070],   // Aspen hub
  ];

  const trains = [];
  for (let i = 0; i < 5; i++) {
    const car = tramCar();
    const t = i / 5;
    const x = points[0][0] + (points[2][0] - points[0][0]) * t;
    const z = points[0][1] + (points[2][1] - points[0][1]) * t;
    const y = heightAt(x, z) + 1;
    car.position.set(x, y, z);
    scene.add(car);
    trains.push({ mesh: car, t, speed: 0.012 + (i % 2) * 0.003 });
  }

  function update(dt) {
    for (const tr of trains) {
      tr.t = (tr.t + tr.speed * dt) % 1;
      const x = points[0][0] + (points[2][0] - points[0][0]) * tr.t;
      const z = points[0][1] + (points[2][1] - points[0][1]) * tr.t;
      tr.mesh.position.set(x, heightAt(x, z) + 1, z);
      tr.mesh.rotation.y = Math.atan2(points[2][0] - points[0][0], points[2][1] - points[0][1]);
    }
  }

  function getSpots() {
    return [
      { x: points[0][0], z: points[0][1], r: 6, kind: 'tram', label: '🚡 Press E — board alpine tram to Aspen' },
      { x: points[2][0], z: points[2][1], r: 6, kind: 'tram', label: '🚡 Press E — board alpine tram to Telluride' },
    ];
  }

  return { update, trains, points, getSpots };
}
