import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { computeTreeAndScatterPositions } from './treeParticles.js';

function compressImageDataUrl(dataUrl) {
    return new Promise(resolve => {
        const img = new Image();
        img.onload = () => {
            const maxDim = CONFIG.photo.maxDimension;
            const { width, height } = img;
            if (width <= maxDim && height <= maxDim) {
                resolve(dataUrl);
                return;
            }
            const scale = maxDim / Math.max(width, height);
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(width * scale);
            canvas.height = Math.round(height * scale);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', CONFIG.photo.jpegQuality));
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
    });
}

export class PhotoManager {
    constructor(photoMeshGroup, matLib, state) {
        this.group = photoMeshGroup;
        this.matLib = matLib;
        this.state = state;
        this.entries = [];
        this._tempVec = new THREE.Vector3();
        this._targetVec = new THREE.Vector3();
    }

    get count() {
        return this.entries.length;
    }

    getMeshes() {
        return this.entries.map(e => e.group);
    }

    getEntryAt(index) {
        if (!this.entries.length) return null;
        const idx = ((index % this.entries.length) + this.entries.length) % this.entries.length;
        return this.entries[idx];
    }

    async addFromFile(file) {
        const rawDataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = ev => resolve(ev.target.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
        const src = await compressImageDataUrl(rawDataUrl);
        return this.addFromSrc(src, file.name);
    }

    addFromSrc(src, name = '') {
        return new Promise((resolve, reject) => {
            const loader = new THREE.TextureLoader();
            loader.load(
                src,
                texture => {
                    texture.colorSpace = THREE.SRGBColorSpace;
                    const entry = this._createEntry(texture, src, name);
                    resolve(entry);
                },
                undefined,
                reject
            );
        });
    }

    _createEntry(texture, src, name) {
        if (!texture.image) return null;
        const aspect = texture.image.width / texture.image.height;
        const photoW = aspect >= 1 ? 1.2 : 1.2 * aspect;
        const photoH = aspect >= 1 ? 1.2 / aspect : 1.2;

        const theme = THEMES[this.state.currentThemeIndex] || THEMES[0];
        const group = new THREE.Group();

        const frameMesh = new THREE.Mesh(
            new THREE.BoxGeometry(photoW + 0.15, photoH + 0.15, 0.1),
            this.matLib[theme.materials.frame]
        );
        group.add(frameMesh);

        const photoMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(photoW, photoH),
            new THREE.MeshBasicMaterial({ map: texture, color: 0xbbbbbb })
        );
        photoMesh.position.z = 0.06;
        group.add(photoMesh);

        const borderMesh = new THREE.Mesh(
            new THREE.BoxGeometry(photoW + 0.25, photoH + 0.25, 0.08),
            this.matLib.snowBorder
        );
        borderMesh.position.z = -0.02;
        borderMesh.visible = theme.showSnowBorder;
        group.add(borderMesh);

        this.group.add(group);

        const { posTree, posScatter } = computeTreeAndScatterPositions(false, true);
        const entry = {
            src,
            name,
            group,
            frameMesh,
            photoMesh,
            borderMesh,
            posTree,
            posScatter,
            baseScale: group.scale.x,
            offset: Math.random() * 100,
            speed: 0.5 + Math.random(),
        };
        this.entries.push(entry);
        return entry;
    }

    applyTheme(theme) {
        const frameMat = this.matLib[theme.materials.frame];
        for (const entry of this.entries) {
            entry.frameMesh.material = frameMat;
            entry.borderMesh.visible = theme.showSnowBorder;
        }
    }

    clear() {
        for (const entry of this.entries) {
            this.group.remove(entry.group);
            entry.frameMesh.geometry.dispose();
            entry.photoMesh.geometry.dispose();
            entry.photoMesh.material.map?.dispose();
            entry.photoMesh.material.dispose();
            entry.borderMesh.geometry.dispose();
        }
        this.entries.length = 0;
        if (this.state.mode === 'FOCUS') {
            this.state.setMode('TREE');
        }
    }

    serialize() {
        return this.entries.map(e => ({ src: e.src, name: e.name }));
    }

    update(dt, camera, invMatrix, theme) {
        const { time, mode, focusTarget, scatterScale } = this.state;
        const floatScale = theme.floatScale;

        for (const entry of this.entries) {
            let target = entry.posTree;
            let s = entry.baseScale;
            let lerpSpeed = 3.0;

            if (mode === 'SCATTER') {
                this._targetVec.copy(entry.posScatter).multiplyScalar(scatterScale);
                target = this._targetVec;
            } else if (mode === 'LETTER') {
                target = entry.posScatter;
            } else if (mode === 'FOCUS') {
                if (entry.group === focusTarget && invMatrix) {
                    this._targetVec.set(0, 0, camera.position.z - 15).applyMatrix4(invMatrix);
                    target = this._targetVec;
                    lerpSpeed = 6.0;
                    entry.group.lookAt(camera.position);
                    s = entry.baseScale * 5.0;
                } else {
                    target = entry.posScatter;
                    s = 0.01;
                }
            }

            this._tempVec.copy(target);
            if (mode === 'TREE') {
                this._tempVec.y += Math.sin(time * entry.speed + entry.offset) * floatScale;
                this._tempVec.x += Math.cos(time * 0.5 * entry.speed + entry.offset) * 0.1;
            }
            entry.group.position.lerp(this._tempVec, lerpSpeed * dt);

            if (mode !== 'FOCUS' && (mode === 'SCATTER' || mode === 'LETTER')) {
                s = entry.baseScale * 2.5;
            }
            entry.group.scale.lerp(this._tempVec.set(s, s, s), 5 * dt);
        }
    }
}
