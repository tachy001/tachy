import * as THREE from 'three';
import { CONFIG } from '../config.js';

export function enableInstancedTwinkle(material, twinkleUniforms) {
    material.customProgramCacheKey = () => 'instanced-twinkle-v1';
    material.onBeforeCompile = shader => {
        shader.uniforms.uTime = twinkleUniforms.uTime;
        shader.uniforms.uTwinkleAmp = twinkleUniforms.uTwinkleAmp;
        shader.vertexShader = shader.vertexShader
            .replace(
                '#include <common>',
                `#include <common>
                attribute float aPhase;
                uniform float uTime;
                varying float vTwinkle;`
            )
            .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                vTwinkle = smoothstep(0.35, 1.0, sin(uTime * 2.2 + aPhase));`
            );
        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
                uniform float uTwinkleAmp;
                varying float vTwinkle;`
            )
            .replace(
                '#include <emissivemap_fragment>',
                `#include <emissivemap_fragment>
                totalEmissiveRadiance *= (0.55 + vTwinkle * 2.2 * uTwinkleAmp);`
            );
    };
    return material;
}

export function createMaterials(textures, twinkleUniforms) {
    const twinkle = mat => enableInstancedTwinkle(mat, twinkleUniforms);

    return {
        // Gold theme ornaments
        gold: twinkle(new THREE.MeshStandardMaterial({
            color: CONFIG.colors.gold, metalness: 1.0, roughness: 0.15,
            envMapIntensity: 2.5, emissive: 0x664400, emissiveIntensity: 0.35,
        })),
        green: twinkle(new THREE.MeshStandardMaterial({
            color: CONFIG.colors.green, metalness: 0.4, roughness: 0.3,
            emissive: 0x001100, emissiveIntensity: 0.2,
        })),
        red: twinkle(new THREE.MeshPhysicalMaterial({
            color: CONFIG.colors.red, metalness: 0.6, roughness: 0.2,
            clearcoat: 1.0, emissive: 0x330000, emissiveIntensity: 0.45,
        })),
        candy: twinkle(new THREE.MeshStandardMaterial({
            map: textures.candyCane, roughness: 0.3, metalness: 0.1, emissive: 0x222222,
        })),

        // Ice theme ornaments
        ice: twinkle(new THREE.MeshPhysicalMaterial({
            color: 0xbbeeff, metalness: 0.35, roughness: 0.08,
            clearcoat: 1.0, clearcoatRoughness: 0.05,
            iridescence: 0.8, iridescenceIOR: 1.3, envMapIntensity: 2.2,
            emissive: 0x003366, emissiveIntensity: 0.45,
        })),
        frozenCyan: twinkle(new THREE.MeshPhysicalMaterial({
            color: 0x00e5ff, metalness: 0.75, roughness: 0.15,
            clearcoat: 1.0, emissive: 0x006688, emissiveIntensity: 0.7,
        })),
        frozenMagenta: twinkle(new THREE.MeshPhysicalMaterial({
            color: 0xe040fb, metalness: 0.65, roughness: 0.18,
            clearcoat: 1.0, emissive: 0x660055, emissiveIntensity: 0.65,
        })),
        snow: twinkle(new THREE.MeshStandardMaterial({
            color: 0xffffff, metalness: 0.1, roughness: 0.6,
            emissive: 0x88aacc, emissiveIntensity: 0.5,
        })),

        // Barbie theme ornaments
        barbieMain: twinkle(new THREE.MeshPhysicalMaterial({
            color: CONFIG.colors.barbieHot, metalness: 0.2, roughness: 0.1,
            clearcoat: 1.0, emissive: 0x440022, emissiveIntensity: 0.35,
        })),
        barbieSoft: twinkle(new THREE.MeshStandardMaterial({
            color: CONFIG.colors.barbieSoft, metalness: 0.1, roughness: 0.4,
            emissive: 0x442233, emissiveIntensity: 0.25,
        })),
        pearl: twinkle(new THREE.MeshPhysicalMaterial({
            color: 0xffffff, metalness: 0.9, roughness: 0.1,
            transmission: 0.1, clearcoat: 1.0, iridescence: 1.0, iridescenceIOR: 1.3,
            emissive: 0x221122, emissiveIntensity: 0.2,
        })),

        // Star topper materials (non-instanced)
        starGold: new THREE.MeshStandardMaterial({
            color: 0xffe082, emissive: 0xff9900, emissiveIntensity: 1.1,
            metalness: 0.9, roughness: 0.15, flatShading: true,
        }),
        starIce: new THREE.MeshPhysicalMaterial({
            color: 0xd8f8ff, emissive: 0x00bbff, emissiveIntensity: 1.15,
            metalness: 0.6, roughness: 0.1, clearcoat: 1.0, flatShading: true,
        }),
        starBarbie: new THREE.MeshStandardMaterial({
            color: 0xff88cc, emissive: 0xff1694, emissiveIntensity: 1.3,
            metalness: 0.6, roughness: 0.15, clearcoat: 1.0, flatShading: true,
        }),

        // Photo frame materials (non-instanced)
        frameGold: new THREE.MeshStandardMaterial({
            color: CONFIG.colors.gold, metalness: 1.0, roughness: 0.2,
        }),
        frameIce: new THREE.MeshPhysicalMaterial({
            color: 0xbbeeff, metalness: 0.35, roughness: 0.08, clearcoat: 1.0,
        }),
        frameBarbie: new THREE.MeshPhysicalMaterial({
            color: CONFIG.colors.barbieHot, metalness: 0.2, roughness: 0.1, clearcoat: 1.0,
        }),
        snowBorder: new THREE.MeshBasicMaterial({
            color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.BackSide,
        }),

        // Dust & background particle materials
        dust: new THREE.MeshBasicMaterial({
            color: 0xffffee, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending,
        }),
        snowFlake: new THREE.PointsMaterial({
            color: 0xffffff, size: 0.75, map: textures.snow,
            transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
        }),
        heartFlake: new THREE.PointsMaterial({
            color: CONFIG.colors.barbieHot, size: 1.1, map: textures.heart,
            transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false,
        }),
    };
}
