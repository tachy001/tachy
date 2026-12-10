import * as THREE from 'three';
import { CONFIG } from '../config.js';

export function setupPointerControls({
    container,
    camera,
    state,
    photoManager,
    getStarMesh,
    onEnterLetter,
    onToggleMode,
    onDropFiles,
}) {
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    let isDragging = false;
    let dragMoved = false;
    let prevX = 0;
    let prevY = 0;
    let pinchStartDist = 0;

    container.addEventListener('pointerdown', e => {
        if (state.uiHidden) return;
        isDragging = true;
        state.isDragging = true;
        dragMoved = false;
        prevX = e.clientX;
        prevY = e.clientY;
    });

    window.addEventListener('pointermove', e => {
        if (!isDragging || state.mode === 'LETTER') return;
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        if (Math.hypot(dx, dy) > 4) dragMoved = true;

        state.rotation.y += dx * 0.005;
        state.rotation.x = THREE.MathUtils.clamp(state.rotation.x + dy * 0.004, -0.8, 0.8);
        if (state.mode === 'SCATTER') {
            state.spinVel.y = dx * 0.06;
            state.spinVel.x = dy * 0.05;
        }

        prevX = e.clientX;
        prevY = e.clientY;
    });

    window.addEventListener('pointerup', e => {
        if (!isDragging) return;
        isDragging = false;
        state.isDragging = false;
        if (dragMoved || state.uiHidden || state.mode === 'LETTER') return;

        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        const starMesh = getStarMesh();
        if (starMesh) {
            const starHits = raycaster.intersectObject(starMesh, false);
            if (starHits.length > 0 && state.letterContent.trim() !== '') {
                onEnterLetter();
                return;
            }
        }

        const photoHits = raycaster.intersectObjects(photoManager.getMeshes(), true);
        if (photoHits.length > 0) {
            let targetGroup = photoHits[0].object;
            while (targetGroup.parent && !photoManager.getMeshes().includes(targetGroup)) {
                targetGroup = targetGroup.parent;
            }
            if (state.mode === 'FOCUS' && state.focusTarget === targetGroup) {
                state.setMode('TREE');
            } else {
                state.setMode('FOCUS');
                state.focusTarget = targetGroup;
            }
        } else if (state.mode === 'FOCUS') {
            state.setMode('TREE');
        }
    });

    container.addEventListener('dblclick', () => {
        if (state.mode === 'LETTER') return;
        onToggleMode();
    });

    container.addEventListener(
        'wheel',
        e => {
            e.preventDefault();
            camera.position.z = THREE.MathUtils.clamp(
                camera.position.z + e.deltaY * 0.03,
                CONFIG.camera.minZ,
                CONFIG.camera.maxZ
            );
        },
        { passive: false }
    );

    container.addEventListener(
        'touchstart',
        e => {
            if (e.touches.length === 2) {
                pinchStartDist = Math.hypot(
                    e.touches[0].clientX - e.touches[1].clientX,
                    e.touches[0].clientY - e.touches[1].clientY
                );
            }
        },
        { passive: true }
    );

    container.addEventListener(
        'touchmove',
        e => {
            if (e.touches.length === 2 && pinchStartDist > 0) {
                const dist = Math.hypot(
                    e.touches[0].clientX - e.touches[1].clientX,
                    e.touches[0].clientY - e.touches[1].clientY
                );
                const delta = pinchStartDist - dist;
                camera.position.z = THREE.MathUtils.clamp(
                    camera.position.z + delta * 0.08,
                    CONFIG.camera.minZ,
                    CONFIG.camera.maxZ
                );
                pinchStartDist = dist;
            }
        },
        { passive: true }
    );

    // Drag & drop files directly onto window
    window.addEventListener('dragover', e => e.preventDefault());
    window.addEventListener('drop', e => {
        e.preventDefault();
        if (e.dataTransfer?.files?.length && onDropFiles) {
            onDropFiles(e.dataTransfer.files);
        }
    });
}
