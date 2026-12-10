import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG } from '../config.js';

export function createSceneManager(container) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(CONFIG.colors.bg);
    scene.fog = new THREE.FogExp2(CONFIG.colors.bg, 0.012);

    const camera = new THREE.PerspectiveCamera(
        CONFIG.camera.fov,
        window.innerWidth / window.innerHeight,
        0.1,
        2000
    );
    camera.position.set(0, 0, CONFIG.camera.initialZ);

    const renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'high-performance',
        depth: true,
    });
    const pr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(pr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    container.appendChild(renderer.domElement);

    const bgGroup = new THREE.Group();
    scene.add(bgGroup);

    const mainGroup = new THREE.Group();
    mainGroup.rotation.x = 0.1;
    scene.add(mainGroup);

    const starGroup = new THREE.Group();
    mainGroup.add(starGroup);

    const photoMeshGroup = new THREE.Group();
    mainGroup.add(photoMeshGroup);

    // Environment map
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new RoomEnvironment();
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    envScene.dispose();
    pmrem.dispose();

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 0.22));
    const bottomLight = new THREE.PointLight(CONFIG.colors.gold, 3, 40);
    bottomLight.position.set(0, -10, 10);
    mainGroup.add(bottomLight);

    const spotGold = new THREE.SpotLight(0xfff0dd, 800);
    spotGold.position.set(40, 60, 40);
    spotGold.angle = 0.4;
    spotGold.decay = 2;
    scene.add(spotGold);

    const spotBlue = new THREE.SpotLight(0x4455ff, 400);
    spotBlue.position.set(-40, 10, -30);
    spotBlue.lookAt(0, 0, 0);
    scene.add(spotBlue);

    // Post-processing
    const bloom = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        1.5,
        0.4,
        0.85
    );
    bloom.threshold = 0.82;
    bloom.strength = 0.48;
    bloom.radius = 0.45;

    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(pr);
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);

    return {
        scene,
        camera,
        renderer,
        composer,
        bgGroup,
        mainGroup,
        starGroup,
        photoMeshGroup,
        resize(onPixelRatioChange) {
            const w = window.innerWidth;
            const h = window.innerHeight;
            const nextPr = Math.min(window.devicePixelRatio || 1, 1.5);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setPixelRatio(nextPr);
            renderer.setSize(w, h);
            composer.setPixelRatio(nextPr);
            composer.setSize(w, h);
            if (onPixelRatioChange) onPixelRatioChange(nextPr);
        },
        render() {
            composer.render();
        },
    };
}
