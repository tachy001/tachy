import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createStarGeometry, createOrnamentGeometries } from './geometries.js';

export function computeTreeAndScatterPositions(isDust, isPhoto = false) {
    const h = CONFIG.particles.treeHeight;
    let t = Math.random();
    const posTree = new THREE.Vector3();

    if (Math.random() > 0.7 && !isDust && !isPhoto) {
        const y = t * h - h / 2;
        const angle = t * Math.PI * 12;
        const rBase = CONFIG.particles.treeRadius * (1.0 - t);
        posTree.set(Math.cos(angle) * rBase, y, Math.sin(angle) * rBase);
    } else {
        t = Math.pow(t, 0.8);
        const y = t * h - h / 2;
        const angle = Math.random() * Math.PI * 2;
        const r = Math.max(0.5, CONFIG.particles.treeRadius * (1.0 - t)) * Math.sqrt(Math.random());
        posTree.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    }

    const rScatter = isDust ? 15 + Math.random() * 25 : 10 + Math.random() * 15;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const posScatter = new THREE.Vector3(
        rScatter * Math.sin(phi) * Math.cos(theta),
        rScatter * Math.sin(phi) * Math.sin(theta),
        rScatter * Math.cos(phi)
    );
    return { posTree, posScatter };
}

export class TreeParticleSystem {
    constructor(mainGroup, starGroup, matLib, glowTexture) {
        this.batches = {};
        this._tempVec = new THREE.Vector3();
        this._targetVec = new THREE.Vector3();
        this._dummy = new THREE.Object3D();

        this._buildParticles(mainGroup, matLib);
        this._buildStarTopper(starGroup, matLib, glowTexture);
    }

    _buildParticles(mainGroup, matLib) {
        const geos = createOrnamentGeometries();
        const buckets = {
            BOX: { geo: geos.box, mat: matLib.green, items: [] },
            GOLD_BOX: { geo: geos.box, mat: matLib.gold, items: [] },
            GOLD_SPHERE: { geo: geos.sphere, mat: matLib.gold, items: [] },
            RED: { geo: geos.sphere, mat: matLib.red, items: [] },
            CANE: { geo: geos.candy, mat: matLib.candy, items: [] },
            DUST: { geo: geos.dust, mat: matLib.dust, items: [] },
        };

        for (let i = 0; i < CONFIG.particles.ornamentCount; i++) {
            const rand = Math.random();
            let type = 'CANE';
            if (rand < 0.35) type = 'BOX';
            else if (rand < 0.70) type = 'GOLD_BOX';
            else if (rand < 0.90) type = 'GOLD_SPHERE';
            else if (rand < 0.96) type = 'RED';

            const { posTree, posScatter } = computeTreeAndScatterPositions(false, false);
            const euler = new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6);
            buckets[type].items.push({
                posTree,
                posScatter,
                currentPos: posTree.clone(),
                quat: new THREE.Quaternion().setFromEuler(euler),
                baseScale: 0.4 + Math.random() * 0.4,
                currentScale: 0.4,
                offset: Math.random() * 100,
                speed: 0.5 + Math.random(),
                isDust: false,
            });
        }

        for (let i = 0; i < CONFIG.particles.dustCount; i++) {
            const { posTree, posScatter } = computeTreeAndScatterPositions(true, false);
            buckets.DUST.items.push({
                posTree,
                posScatter,
                currentPos: posTree.clone(),
                quat: new THREE.Quaternion(),
                baseScale: 0.5 + Math.random(),
                currentScale: 0.5,
                offset: Math.random() * 100,
                speed: 0.5 + Math.random(),
                isDust: true,
            });
        }

        for (const [type, bucket] of Object.entries(buckets)) {
            const geo = bucket.geo.clone();
            const phases = new Float32Array(bucket.items.length);
            for (let i = 0; i < phases.length; i++) {
                phases[i] = Math.random() * Math.PI * 2;
            }
            geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
            const mesh = new THREE.InstancedMesh(geo, bucket.mat, bucket.items.length);
            mesh.frustumCulled = false;
            mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            mainGroup.add(mesh);
            this.batches[type] = { mesh, items: bucket.items };
        }
    }

    _buildStarTopper(starGroup, matLib, glowTexture) {
        const star = new THREE.Mesh(createStarGeometry(1.45, 0.62, 0.42), matLib.starGold);
        star.position.set(0, CONFIG.particles.treeHeight / 2 + 1.4, 0);

        const halo = new THREE.Sprite(
            new THREE.SpriteMaterial({
                map: glowTexture,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                transparent: true,
                opacity: 0.8,
                color: 0xffaa00,
            })
        );
        halo.position.copy(star.position);
        halo.scale.set(7.2, 7.2, 1);

        starGroup.add(star);
        starGroup.add(halo);
        this.starMesh = star;
        this.starHalo = halo;
    }

    applyTheme(theme, matLib) {
        for (const [type, matKey] of Object.entries(theme.materials)) {
            if (this.batches[type] && matLib[matKey]) {
                this.batches[type].mesh.material = matLib[matKey];
            }
        }
        matLib.dust.color.setHex(theme.dustColor);
        if (this.starMesh && matLib[theme.materials.star]) {
            this.starMesh.material = matLib[theme.materials.star];
        }
        if (this.starHalo) {
            this.starHalo.material.color.setHex(theme.starHaloColor);
        }
    }

    update(dt, state, theme) {
        const { time, mode, scatterScale } = state;
        const floatScale = theme.floatScale;
        const isIce = theme.id === 1;

        for (const batch of Object.values(this.batches)) {
            const { mesh, items } = batch;
            for (let i = 0; i < items.length; i++) {
                const p = items[i];
                let target = p.posTree;
                let targetScale = p.baseScale;

                if (mode === 'SCATTER') {
                    this._targetVec.copy(p.posScatter).multiplyScalar(scatterScale);
                    target = this._targetVec;
                } else if (mode === 'LETTER' || mode === 'FOCUS') {
                    target = p.posScatter;
                    if (mode === 'FOCUS') targetScale = 0.01;
                }

                this._tempVec.copy(target);
                if (mode === 'TREE') {
                    this._tempVec.y += Math.sin(time * p.speed + p.offset) * floatScale;
                    this._tempVec.x += Math.cos(time * 0.5 * p.speed + p.offset) * 0.1;
                }
                p.currentPos.lerp(this._tempVec, 3.0 * dt);

                if (mode !== 'FOCUS') {
                    if (p.isDust) {
                        targetScale = p.baseScale * (0.5 + 0.5 * Math.sin(time * 3 + p.offset));
                    } else if (isIce && mode === 'TREE') {
                        targetScale *= 1.0 + 0.2 * Math.sin(time * 3 + p.offset);
                    }
                }
                p.currentScale += (targetScale - p.currentScale) * Math.min(1, 5 * dt);

                this._dummy.position.copy(p.currentPos);
                this._dummy.quaternion.copy(p.quat);
                this._dummy.scale.setScalar(p.currentScale);
                this._dummy.updateMatrix();
                mesh.setMatrixAt(i, this._dummy.matrix);
            }
            mesh.instanceMatrix.needsUpdate = true;
        }

        if (this.starMesh) {
            this.starMesh.rotation.y -= dt;
            this.starMesh.rotation.z = Math.sin(time) * 0.12;
            const pulse = 1.0 + Math.sin(time * 2) * 0.08;
            this.starMesh.scale.setScalar(pulse);
            if (this.starHalo) {
                this.starHalo.scale.setScalar(7.2 * pulse);
            }
        }
    }
}
