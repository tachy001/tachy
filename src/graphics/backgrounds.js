import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class BackgroundSystem {
    constructor(bgGroup, matLib, twinkleUniforms) {
        this.galaxy = this._createGalaxy(bgGroup, twinkleUniforms);
        this.snow = this._createSnow(bgGroup, matLib);
        this.hearts = this._createHearts(bgGroup, matLib);
    }

    _createGalaxy(bgGroup, twinkleUniforms) {
        const geometry = new THREE.BufferGeometry();
        const count = 3000;
        const pos = new Float32Array(count * 3);
        const sizes = new Float32Array(count);
        const colors = new Float32Array(count * 3);
        const phases = new Float32Array(count);

        const c1 = new THREE.Color(0x88aaff);
        const c2 = new THREE.Color(0xffffee);
        const c3 = new THREE.Color(0xffd700);

        for (let i = 0; i < count; i++) {
            const r = 65 + Math.random() * 240;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            pos[i * 3 + 2] = r * Math.cos(phi);
            sizes[i] = 1.0 + Math.random() * 2.2;
            phases[i] = Math.random() * Math.PI * 2;

            const c = Math.random();
            const finalC = c < 0.6 ? c2 : c < 0.9 ? c1 : c3;
            colors[i * 3] = finalC.r;
            colors[i * 3 + 1] = finalC.g;
            colors[i * 3 + 2] = finalC.b;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: twinkleUniforms.uTime,
                uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
            },
            vertexShader: `
                attribute float size;
                attribute float aPhase;
                attribute vec3 color;
                uniform float uTime;
                uniform float uPixelRatio;
                varying vec3 vColor;
                varying float vAlpha;
                void main() {
                    vColor = color;
                    vAlpha = 0.45 + 0.55 * sin(uTime * 1.4 + aPhase);
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = size * uPixelRatio * (180.0 / -mvPosition.z);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                varying vec3 vColor;
                varying float vAlpha;
                void main() {
                    float d = length(gl_PointCoord - vec2(0.5));
                    if (d > 0.5) discard;
                    float glow = pow(1.0 - d * 2.0, 2.0);
                    gl_FragColor = vec4(vColor, glow * vAlpha * 0.85);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });

        const points = new THREE.Points(geometry, mat);
        bgGroup.add(points);
        return points;
    }

    _createSnow(bgGroup, matLib) {
        const geometry = new THREE.BufferGeometry();
        const count = CONFIG.particles.snowCount;
        const pos = new Float32Array(count * 3);
        const velocities = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 260;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 130;
            pos[i * 3 + 2] = -65 + Math.random() * 77;
            velocities[i] = 1.0 + Math.random();
        }
        geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 1));

        const points = new THREE.Points(geometry, matLib.snowFlake);
        points.frustumCulled = false;
        points.visible = false;
        bgGroup.add(points);
        return points;
    }

    _createHearts(bgGroup, matLib) {
        const geometry = new THREE.BufferGeometry();
        const count = CONFIG.particles.heartCount;
        const pos = new Float32Array(count * 3);
        const velocities = new Float32Array(count);
        const colors = new Float32Array(count * 3);

        const c1 = new THREE.Color(CONFIG.colors.barbieHot);
        const c2 = new THREE.Color(CONFIG.colors.barbieSoft);
        const c3 = new THREE.Color(0xffffff);

        for (let i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 260;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 130;
            pos[i * 3 + 2] = -65 + Math.random() * 77;
            velocities[i] = 0.5 + Math.random() * 0.8;

            const c = Math.random();
            const finalC = c < 0.4 ? c1 : c < 0.7 ? c2 : c3;
            colors[i * 3] = finalC.r;
            colors[i * 3 + 1] = finalC.g;
            colors[i * 3 + 2] = finalC.b;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 1));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const mat = matLib.heartFlake.clone();
        mat.vertexColors = true;
        const points = new THREE.Points(geometry, mat);
        points.frustumCulled = false;
        points.visible = false;
        bgGroup.add(points);
        return points;
    }

    setPixelRatio(pr) {
        if (this.galaxy?.material?.uniforms?.uPixelRatio) {
            this.galaxy.material.uniforms.uPixelRatio.value = pr;
        }
    }

    applyTheme(theme) {
        this.galaxy.visible = theme.background === 'galaxy';
        this.snow.visible = theme.background === 'snow';
        this.hearts.visible = theme.background === 'hearts';
    }

    update(dt, time) {
        if (this.galaxy.visible) {
            this.galaxy.rotation.y -= 0.05 * dt;
            return;
        }

        const sys = this.snow.visible ? this.snow : this.hearts.visible ? this.hearts : null;
        if (!sys) return;

        const positions = sys.geometry.attributes.position.array;
        const velocities = sys.geometry.attributes.velocity.array;
        const count = this.snow.visible ? CONFIG.particles.snowCount : CONFIG.particles.heartCount;

        for (let i = 0; i < count; i++) {
            const ix = i * 3;
            positions[ix] += Math.sin(time * 0.7 + i) * 1.2 * dt;
            if (positions[ix] > 130) positions[ix] = -130;
            else if (positions[ix] < -130) positions[ix] = 130;

            positions[ix + 1] -= CONFIG.particles.snowSpeed * velocities[i] * dt;
            if (positions[ix + 1] < -65) positions[ix + 1] = 65;
        }
        sys.geometry.attributes.position.needsUpdate = true;
    }
}
