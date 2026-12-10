import * as THREE from 'three';
import { THEMES } from './config.js';
import { createState } from './state.js';
import { createTextures } from './graphics/textures.js';
import { createMaterials } from './graphics/materials.js';
import { createSceneManager } from './graphics/sceneManager.js';
import { TreeParticleSystem } from './graphics/treeParticles.js';
import { BackgroundSystem } from './graphics/backgrounds.js';
import { PhotoManager } from './graphics/photoWall.js';
import { setupPointerControls } from './interaction/pointerControls.js';
import { GestureController } from './interaction/gestureControls.js';
import { UIController } from './ui/uiController.js';

function bootstrap() {
    const state = createState();
    const clock = new THREE.Clock();
    const invMatrix = new THREE.Matrix4();
    const twinkleUniforms = {
        uTime: { value: 0 },
        uTwinkleAmp: { value: 1.0 },
    };

    const container = document.getElementById('canvas-container');
    const sceneManager = createSceneManager(container);
    const textures = createTextures();
    const matLib = createMaterials(textures, twinkleUniforms);

    const treeSystem = new TreeParticleSystem(
        sceneManager.mainGroup,
        sceneManager.starGroup,
        matLib,
        textures.glow
    );
    const backgroundSystem = new BackgroundSystem(sceneManager.bgGroup, matLib, twinkleUniforms);
    const photoManager = new PhotoManager(sceneManager.photoMeshGroup, matLib, state);

    let uiController = null;

    const switchTheme = (themeIndex, showNotification = false) => {
        const idx = ((themeIndex % THEMES.length) + THEMES.length) % THEMES.length;
        state.currentThemeIndex = idx;
        const theme = THEMES[idx];

        sceneManager.renderer.toneMappingExposure = theme.exposure;
        sceneManager.scene.fog.color.setHex(theme.bgHex);
        sceneManager.scene.background.setHex(theme.bgHex);

        treeSystem.applyTheme(theme, matLib);
        backgroundSystem.applyTheme(theme);
        photoManager.applyTheme(theme);
        uiController?.applyThemeUI(theme);

        if (showNotification) {
            uiController?.showToast(`已切换主题：${theme.name}`);
        }
    };

    const gestureController = new GestureController({
        videoEl: document.getElementById('webcam'),
        state,
        photoManager,
        getStarMesh: () => treeSystem.starMesh,
        onEnterLetter: () => uiController?.enterLetterMode(),
        onSwitchTheme: switchTheme,
        onStatusChange: (enabled, detected) => uiController?.updateGestureBadge(enabled, detected),
    });

    uiController = new UIController({
        state,
        photoManager,
        sceneManager: {
            resize: () => sceneManager.resize(pr => backgroundSystem.setPixelRatio(pr)),
        },
        gestureController,
        onSwitchTheme: switchTheme,
    });

    setupPointerControls({
        container,
        camera: sceneManager.camera,
        state,
        photoManager,
        getStarMesh: () => treeSystem.starMesh,
        onEnterLetter: () => uiController.enterLetterMode(),
        onToggleMode: () => uiController.toggleTreeScatterMode(),
        onDropFiles: files => uiController.handleDroppedFiles(files),
    });

    switchTheme(0, false);

    // Expose debug handle
    window.__LUXURY_TREE__ = {
        state,
        switchTheme,
        photoManager,
    };

    const loader = document.getElementById('loader');
    loader.style.opacity = 0;
    setTimeout(() => loader.remove(), 900);

    const animate = () => {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.1);
        state.time = clock.elapsedTime;
        twinkleUniforms.uTime.value = state.time;
        twinkleUniforms.uTwinkleAmp.value = state.mode === 'TREE' ? 1.0 : 0.35;

        const theme = THEMES[state.currentThemeIndex] || THEMES[0];
        const inputX = state.hand.detected ? state.hand.x : 0;

        if (state.mode === 'LETTER') {
            state.rotation.x = THREE.MathUtils.lerp(state.rotation.x, Math.PI / 4, dt * 1.5);
            state.rotation.y -= 0.1 * dt;
        } else if (state.mode === 'TREE') {
            if (!state.isDragging) {
                state.rotation.y -= theme.treeSpeed * dt;
                state.rotation.x = THREE.MathUtils.lerp(state.rotation.x, 0.15, dt * 2.0);
            }
            sceneManager.mainGroup.rotation.z = THREE.MathUtils.lerp(
                sceneManager.mainGroup.rotation.z,
                inputX * 0.1,
                dt * 2
            );
        } else if (state.mode === 'SCATTER') {
            state.rotation.y += state.spinVel.y * dt;
            state.rotation.x += state.spinVel.x * dt;
            if (!state.hand.detected) {
                state.spinVel.x *= 0.95;
                state.spinVel.y *= 0.95;
            }
        } else if (state.mode === 'FOCUS') {
            invMatrix.copy(sceneManager.mainGroup.matrixWorld).invert();
        }

        sceneManager.mainGroup.rotation.y = state.rotation.y;
        sceneManager.mainGroup.rotation.x = state.rotation.x;

        backgroundSystem.update(dt, state.time);
        treeSystem.update(dt, state, theme);
        photoManager.update(
            dt,
            sceneManager.camera,
            state.mode === 'FOCUS' ? invMatrix : null,
            theme
        );

        sceneManager.render();
    };

    animate();
}

bootstrap();
