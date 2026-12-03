// controllers.js - airport controllers as people
import * as THREE from 'three';

export function buildControllers(scene, hubs) {
  // v57 version: controllers as people who assign gates
  const controllers = [];
  for (const hub of hubs || []) {
    // placeholder structure matching v57 intent
    controllers.push({ hub: hub.name, assignGate() {} });
  }
  return controllers;
}
