import * as THREE from 'three';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { CONFIG, THEMES } from '../config.js';

export class GestureController {
    constructor({ videoEl, state, photoManager, getStarMesh, onEnterLetter, onSwitchTheme, onStatusChange }) {
        this.videoEl = videoEl;
        this.state = state;
        this.photoManager = photoManager;
        this.getStarMesh = getStarMesh;
        this.onEnterLetter = onEnterLetter;
        this.onSwitchTheme = onSwitchTheme;
        this.onStatusChange = onStatusChange;

        this.handLandmarker = null;
        this.stream = null;
        this.rafId = null;
        this.lastVideoTime = -1;
    }

    async toggle() {
        if (this.state.gestureEnabled) {
            this.disable();
            return false;
        }
        return this.enable();
    }

    async enable() {
        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error('当前环境不支持摄像头手势（需要 localhost 或 HTTPS）');
        }

        if (!this.handLandmarker) {
            const vision = await FilesetResolver.forVisionTasks(
                'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm'
            );
            this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
                baseOptions: {
                    modelAssetPath:
                        'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
                    delegate: 'GPU',
                },
                runningMode: 'VIDEO',
                numHands: 1,
            });
        }

        this.stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        });
        this.videoEl.srcObject = this.stream;
        await this.videoEl.play();

        this.state.gestureEnabled = true;
        this.onStatusChange?.(true, false);
        this._loop();
        return true;
    }

    disable() {
        this.state.gestureEnabled = false;
        this.state.hand.detected = false;
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        if (this.stream) {
            this.stream.getTracks().forEach(t => t.stop());
            this.stream = null;
        }
        if (this.videoEl) {
            this.videoEl.srcObject = null;
        }
        this.onStatusChange?.(false, false);
    }

    _loop() {
        if (!this.state.gestureEnabled) return;
        if (this.videoEl && this.lastVideoTime !== this.videoEl.currentTime && this.handLandmarker) {
            this.lastVideoTime = this.videoEl.currentTime;
            const result = this.handLandmarker.detectForVideo(this.videoEl, performance.now());
            if (result.landmarks?.[0]) {
                if (!this.state.hand.detected) this.onStatusChange?.(true, true);
                this._processGestures(result.landmarks[0]);
            } else {
                if (this.state.hand.detected) this.onStatusChange?.(true, false);
                this.state.hand.detected = false;
            }
        }
        this.rafId = requestAnimationFrame(() => this._loop());
    }

    _processGestures(lm) {
        this.state.hand.detected = true;
        if (this.state.mode === 'LETTER') return;

        const dist = (i, j) => Math.hypot(lm[i].x - lm[j].x, lm[i].y - lm[j].y);
        const dIndex = dist(8, 0);
        const dMiddle = dist(12, 0);
        const dRing = dist(16, 0);
        const dPinky = dist(20, 0);
        const palmSize = dist(0, 9);

        // OK-sign opens letter
        if (dist(4, 8) < 0.05 && dMiddle > 0.15 && dMiddle > dIndex * 1.2) {
            if (this.state.letterContent.trim() !== '' && Date.now() - this.state.letterLastTriggerTime > 1000) {
                this.state.letterLastTriggerTime = Date.now();
                this.onEnterLetter();
            }
            return;
        }

        // Thumbs-up or 4-fingers-open switches theme
        const areFourFingersOpen =
            dIndex > palmSize * 1.3 &&
            dMiddle > palmSize * 1.3 &&
            dRing > palmSize * 1.3 &&
            dPinky > palmSize * 1.3;
        const isOldSwitchGesture = areFourFingersOpen && dist(4, 9) < palmSize * 0.6;
        const isThumbsUpGesture =
            dist(4, 9) > palmSize * 0.85 &&
            dist(8, 9) < palmSize * 0.65 &&
            dist(12, 9) < palmSize * 0.65 &&
            dist(16, 9) < palmSize * 0.65 &&
            dist(20, 9) < palmSize * 0.65;

        if ((isOldSwitchGesture || isThumbsUpGesture) && this.state.isGestureSwitchEnabled) {
            if (Date.now() - this.state.gestureDebounceTimer > 2000) {
                this.onSwitchTheme((this.state.currentThemeIndex + 1) % THEMES.length, true);
                this.state.gestureDebounceTimer = Date.now();
            }
        }

        const isPointing = dIndex > 0.1 && dMiddle < dIndex * 0.7 && dRing < dIndex * 0.7;
        const avgSpread = (dIndex + dMiddle + dRing + dPinky) / 4;
        const isPalmOpen = avgSpread > CONFIG.gestures.palmOpenThreshold;

        if (isPointing) {
            this.state.mode = 'FOCUS';
            if (!this.state.wasPointing) {
                const entry = this.photoManager.getEntryAt(++this.state.currentPhotoIndex);
                this.state.focusTarget = entry ? entry.group : this.getStarMesh();
            }
            this.state.wasPointing = true;
            this.state.hasPalmCenter = false;
            this.state.spinVel.x *= 0.9;
            this.state.spinVel.y *= 0.9;
        } else {
            this.state.wasPointing = false;
            if (isPalmOpen) {
                if (this.state.mode !== 'SCATTER' || !this.state.hasPalmCenter) {
                    this.state.palmCenter = { x: lm[9].x, y: lm[9].y };
                    this.state.hasPalmCenter = true;
                    this.state.gestureBaseSpread = avgSpread;
                    this.state.scatterScale = 1.0;
                }
                this.state.mode = 'SCATTER';
                if (this.state.gestureBaseSpread) {
                    const targetScale = THREE.MathUtils.clamp(
                        Math.pow(this.state.gestureBaseSpread / avgSpread, 2),
                        0.1,
                        5.0
                    );
                    this.state.scatterScale += (targetScale - this.state.scatterScale) * 0.15;
                }
                const gain = CONFIG.gestures.sensitivity;
                const dx = lm[9].x - this.state.palmCenter.x;
                const dy = lm[9].y - this.state.palmCenter.y;
                this.state.spinVel.x += (THREE.MathUtils.clamp(-dy * gain, -3, 3) - this.state.spinVel.x) * 0.2;
                this.state.spinVel.y += (THREE.MathUtils.clamp(dx * gain, -3, 3) - this.state.spinVel.y) * 0.2;
            } else {
                this.state.mode = 'TREE';
                this.state.hasPalmCenter = false;
                this.state.scatterScale = 1.0;
                this.state.spinVel.x *= 0.9;
                this.state.spinVel.y *= 0.9;
            }
        }

        if (this.state.mode !== 'FOCUS') {
            this.state.hand.x += ((lm[9].x - 0.5) * 3.0 - this.state.hand.x) * 0.1;
        }
    }
}
