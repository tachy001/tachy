import * as THREE from 'three';

export function createStarGeometry(outerR = 1.45, innerR = 0.62, depth = 0.42) {
    const positions = [];
    const numPoints = 5;
    const step = Math.PI / numPoints;
    const ring = [];

    for (let i = 0; i < numPoints * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const angle = Math.PI / 2 + i * step;
        ring.push([Math.cos(angle) * r, Math.sin(angle) * r, 0]);
    }

    const front = [0, 0, depth];
    const back = [0, 0, -depth];
    for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        positions.push(...front, ...a, ...b);
        positions.push(...back, ...b, ...a);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
}

export function createOrnamentGeometries() {
    const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.5, 0),
        new THREE.Vector3(0, 0.3, 0),
        new THREE.Vector3(0.1, 0.5, 0),
        new THREE.Vector3(0.3, 0.4, 0),
    ]);

    return {
        sphere: new THREE.SphereGeometry(0.34, 16, 16),
        box: new THREE.BoxGeometry(0.42, 0.42, 0.42),
        candy: new THREE.TubeGeometry(curve, 8, 0.08, 6, false),
        dust: new THREE.OctahedronGeometry(0.11, 0),
    };
}
