
const cd = document.getElementById('cd-time');
const message = document.getElementById('message');
const replay = document.getElementById('toggle-replay');
const overlay = document.getElementById('overlay');
const muteBtn = document.getElementById('muteBtn');
const fsBtn = document.getElementById('fsBtn');

const sounds = {
    tick: new Audio('audio/countdown.wav'),
    midnight: new Audio('audio/firework.wav')
};

sounds.tick.preload = 'auto';
sounds.midnight.preload = 'auto';
sounds.midnight.loop = true;

let muted = true;
let scene = null;
let celebrated = false;
let started = false;
let countdownFrame = null;
let fireworksActive = false;
let fallbackAudioTimer = null;

// ========================================
// WELCOME POPUP
// ========================================

const welcomeStyle = document.createElement('style');

welcomeStyle.textContent = `
    #welcome-screen {
        position: fixed;
        inset: 0;
        z-index: 99999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: rgba(3, 5, 15, 0.78);
        backdrop-filter: blur(12px);
        font-family: Arial, sans-serif;
        transition: opacity 0.6s ease;
    }

    #welcome-card {
        width: 100%;
        max-width: 420px;
        box-sizing: border-box;
        padding: 38px 28px;
        text-align: center;
        color: white;
        border: 1px solid rgba(255, 215, 0, 0.35);
        border-radius: 24px;
        background: linear-gradient(
            145deg,
            rgba(24, 27, 45, 0.98),
            rgba(7, 9, 20, 0.98)
        );
        box-shadow:
            0 0 60px rgba(255, 215, 0, 0.08),
            0 25px 80px rgba(0, 0, 0, 0.5);
        animation: welcomeEntrance 0.8s ease both;
    }

    #welcome-icon {
        color: #ffd700;
        margin-bottom: 20px;
        animation: goldenPulse 2.5s infinite;
    }

    #welcome-year {
        font-size: 15px;
        letter-spacing: 6px;
        color: #ffd700;
        margin-bottom: 12px;
    }

    #welcome-card h1 {
        font-size: 32px;
        line-height: 1.2;
        margin: 0 0 16px;
        color: white;
    }

    #welcome-card p {
        color: #b7bac8;
        font-size: 15px;
        line-height: 1.6;
        margin: 0 0 28px;
    }

    #welcome-sound {
        width: 100%;
        padding: 16px 20px;
        border: none;
        border-radius: 12px;
        background: linear-gradient(
            135deg,
            #fff1a0,
            #ffd700,
            #e8ad16
        );
        color: #171717;
        font-size: 16px;
        font-weight: bold;
        cursor: pointer;
        transition:
            transform 0.25s ease,
            box-shadow 0.25s ease;
    }

    #welcome-sound:hover {
        transform: translateY(-3px);
        box-shadow: 0 0 30px rgba(255, 215, 0, 0.35);
    }

    #welcome-sound:active {
        transform: scale(0.97);
    }

    #welcome-silent {
        display: block;
        margin: 18px auto 0;
        padding: 8px;
        background: transparent;
        border: none;
        color: #a0a4b8;
        font-size: 13px;
        cursor: pointer;
        transition: color 0.25s ease;
    }

    #welcome-silent:hover {
        color: white;
    }

    #welcome-sound:focus-visible,
    #welcome-silent:focus-visible {
        outline: 2px solid #ffd700;
        outline-offset: 5px;
    }

    @keyframes welcomeEntrance {
        from {
            opacity: 0;
            transform: translateY(24px) scale(0.96);
        }
        to {
            opacity: 1;
            transform: translateY(0) scale(1);
        }
    }

    @keyframes goldenPulse {
        0%, 100% {
            filter: drop-shadow(
                0 0 5px rgba(255, 215, 0, 0.2)
            );
        }
        50% {
            filter: drop-shadow(
                0 0 18px rgba(255, 215, 0, 0.65)
            );
        }
    }

    @media (max-width: 480px) {
        #welcome-card {
            padding: 30px 22px;
        }

        #welcome-card h1 {
            font-size: 27px;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        #welcome-card,
        #welcome-icon {
            animation: none;
        }
    }
`;

document.head.appendChild(welcomeStyle);

const welcomeScreen = document.createElement('div');

welcomeScreen.id = 'welcome-screen';
welcomeScreen.setAttribute('role', 'dialog');
welcomeScreen.setAttribute('aria-modal', 'true');
welcomeScreen.setAttribute(
    'aria-labelledby',
    'welcome-title'
);

welcomeScreen.innerHTML = `
    <div id="welcome-card">

        <div id="welcome-icon">
            <svg
                width="54"
                height="54"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <path d="M11 5L6 9H3V15H6L11 19V5Z"/>
                <path d="M15.5 8.5a5 5 0 0 1 0 7"/>
                <path d="M18.5 5.5a9 9 0 0 1 0 13"/>
            </svg>
        </div>

        <div id="welcome-year">2026 — 2027</div>

        <h1 id="welcome-title">
            Welcome to 2027
        </h1>

        <p>
            Experience the countdown, fireworks
            and the magic of a new beginning
            with sound.
        </p>

        <button id="welcome-sound">
            Enable Sound &amp; Start
        </button>

        <button id="welcome-silent">
            Continue without sound
        </button>

    </div>
`;

document.body.appendChild(welcomeScreen);

const welcomeSound =
    document.getElementById('welcome-sound');

const welcomeSilent =
    document.getElementById('welcome-silent');

welcomeSound.disabled = true;
welcomeSilent.disabled = true;

welcomeSound.textContent = 'Loading celebration...';

cd.style.opacity = '0';
message.style.opacity = '0';
replay.style.display = 'none';
muteBtn.style.display = 'none';

let sceneReady = false;

// ========================================
// AUDIO SYSTEM
// ========================================

function updateAudioButton() {
    muteBtn.textContent =
        muted ? 'Audio: OFF' : 'Audio: ON';
}

function play(name) {
    if (muted) return;

    const audio = sounds[name];

    audio.currentTime = 0;

    audio.play().catch(error => {
        console.warn('Audio playback failed:', error);
    });
}

function startFireworkAudio() {
    fireworksActive = true;

    sounds.midnight.loop = true;
    sounds.midnight.currentTime = 0;

    if (!muted) {
        sounds.midnight.play().catch(error => {
            console.warn('Firework audio failed:', error);
        });
    }
}

function stopFireworkAudio() {
    fireworksActive = false;

    sounds.midnight.pause();
    sounds.midnight.currentTime = 0;

    clearTimeout(fallbackAudioTimer);
    fallbackAudioTimer = null;
}

function startExperience(withSound) {
    if (started || !sceneReady) return;

    started = true;
    muted = !withSound;

    welcomeSound.disabled = true;
    welcomeSilent.disabled = true;

    Object.values(sounds).forEach(audio => {
        audio.muted = muted;
    });

    // Start audio directly inside the user's click.
    // This provides the browser's required interaction.

    if (withSound) {
        sounds.tick.currentTime = 0;

        sounds.tick.play().catch(error => {
            console.warn('Countdown audio failed:', error);
        });

        // Prepare the firework sound for later playback.

        sounds.midnight.volume = 0;

        sounds.midnight.play().then(() => {
            if (!fireworksActive) {
                sounds.midnight.pause();
                sounds.midnight.currentTime = 0;
            }

            sounds.midnight.volume = 1;

        }).catch(() => {
            sounds.midnight.volume = 1;
        });
    }

    welcomeScreen.style.opacity = '0';
    welcomeScreen.style.pointerEvents = 'none';

    setTimeout(() => {
        welcomeScreen.remove();
    }, 600);

    muteBtn.style.display = '';
    updateAudioButton();

    countdown(withSound);
}

welcomeSound.onclick = () => {
    startExperience(true);
};

welcomeSilent.onclick = () => {
    startExperience(false);
};

function enableWelcomeButtons() {
    sceneReady = true;

    welcomeSound.disabled = false;
    welcomeSilent.disabled = false;

    welcomeSound.textContent = 'Enable Sound & Start';
}

muteBtn.onclick = () => {
    muted = !muted;

    Object.values(sounds).forEach(audio => {
        audio.muted = muted;
    });

    updateAudioButton();

    if (muted) {
        sounds.tick.pause();
        sounds.midnight.pause();

    } else if (fireworksActive) {
        sounds.midnight.play().catch(console.warn);

    } else if (!celebrated) {
        play('tick');
    }
};

// ========================================
// COUNTDOWN
// ========================================

function countdown(firstTickAlreadyPlaying = false) {
    cancelAnimationFrame(countdownFrame);

    stopFireworkAudio();

    if (!firstTickAlreadyPlaying) {
        sounds.tick.pause();
        sounds.tick.currentTime = 0;
    }

    celebrated = false;

    replay.style.display = 'none';
    message.style.opacity = '0';

    cd.style.transition = 'none';
    cd.style.opacity = '1';
    cd.style.transform = 'none';
    cd.textContent = '3';

    if (scene) {
        scene.resetFireworks();
        scene.addText('2026');
    }

    const start = performance.now();

    let last = firstTickAlreadyPlaying ? 3 : 0;

    function frame(now) {
        const remaining = Math.max(
            0,
            Math.ceil((3000 - (now - start)) / 1000)
        );

        if (remaining !== last && remaining > 0) {
            cd.textContent = remaining;

            play('tick');

            last = remaining;
        }

        if (remaining > 0) {
            countdownFrame =
                requestAnimationFrame(frame);
        } else {
            celebrate();
        }
    }

    countdownFrame = requestAnimationFrame(frame);
}

function celebrate() {
    if (celebrated) return;

    celebrated = true;

    cd.style.transition =
        'opacity .5s, transform .5s';

    cd.style.opacity = '0';
    cd.style.transform = 'scale(2)';

    message.style.transition = 'opacity 1s';
    message.style.opacity = '1';

    overlay.animate(
        [
            { opacity: 0.85 },
            { opacity: 0 }
        ],
        { duration: 900 }
    );

    sounds.tick.pause();

    startFireworkAudio();

    if (scene && scene.fontsLoaded) {
        scene.triggerCelebration();

    } else {
        fallbackAudioTimer = setTimeout(
            stopFireworkAudio,
            12000
        );
    }

    replay.style.display = 'block';
}

replay.onclick = () => {
    if (!muted) {
        play('tick');
        countdown(true);
    } else {
        countdown();
    }
};

fsBtn.onclick = () => {
    if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
    } else {
        document.documentElement
            .requestFullscreen()
            .catch(() => {});
    }
};

// ========================================
// THREE.JS SCENE
// ========================================

(async () => {
    try {
        const [
            THREE,
            { FontLoader },
            { TextGeometry },
            { default: gsap }
        ] = await Promise.all([
            import('https://esm.sh/three@0.160.0'),
            import('https://esm.sh/three@0.160.0/examples/jsm/loaders/FontLoader.js'),
            import('https://esm.sh/three@0.160.0/examples/jsm/geometries/TextGeometry.js'),
            import('https://esm.sh/gsap@3.12.5')
        ]);

        class Scene {
            constructor(canvas) {
                this.canvas = canvas;

                this.renderer = new THREE.WebGLRenderer({
                    canvas,
                    antialias: true
                });

                this.renderer.setPixelRatio(
                    Math.min(window.devicePixelRatio, 2)
                );

                this.renderer.setSize(
                    window.innerWidth,
                    window.innerHeight
                );

                this.renderer.shadowMap.enabled = true;

                this.renderer.shadowMap.type =
                    THREE.PCFSoftShadowMap;

                this.scene = new THREE.Scene();

                this.camera = new THREE.PerspectiveCamera(
                    75,
                    window.innerWidth / window.innerHeight,
                    0.1,
                    1000
                );

                this.camera.position.set(0, 5, 25);
                this.camera.lookAt(0, 5, 0);

                this.fontsLoaded = false;
                this.textMesh = null;
                this.digits = [];
                this.fireworks = [];
                this.currentText = '2026';
                this.slideTimeline = null;
                this.fireworkInterval = null;
                this.fireworkTimeout = null;
                this.sliding = false;
                this.celebrationRunning = false;

                this.ready = this.init();
            }

            async init() {
                this.addBackground();
                this.addStars();
                this.addCity();
                this.addLights();

                this.animate();

                await this.loadFonts();

                this.addText('2026');

                window.addEventListener(
                    'resize',
                    () => this.onWindowResize()
                );

                window.addEventListener(
                    'mousemove',
                    event => this.onMouseMove(event)
                );
            }

            addBackground() {
                this.scene.background =
                    new THREE.CubeTextureLoader()
                        .setPath(
                            'https://threejs.org/examples/textures/cube/MilkyWay/'
                        )
                        .load([
                            'dark-s_px.jpg',
                            'dark-s_nx.jpg',
                            'dark-s_py.jpg',
                            'dark-s_ny.jpg',
                            'dark-s_pz.jpg',
                            'dark-s_nz.jpg'
                        ]);
            }

            addLights() {
                const ambientLight =
                    new THREE.AmbientLight(
                        0x202040,
                        0.5
                    );

                this.scene.add(ambientLight);

                const directionalLight =
                    new THREE.DirectionalLight(
                        0xffe0a0,
                        1.5
                    );

                directionalLight.position.set(5, 10, 7);
                directionalLight.castShadow = true;

                this.scene.add(directionalLight);

                const pointLight =
                    new THREE.PointLight(
                        0xff00ff,
                        1,
                        50
                    );

                pointLight.position.set(-10, 10, -10);

                this.scene.add(pointLight);
            }

            addStars() {
                const geometry =
                    new THREE.BufferGeometry();

                const vertices = [];

                for (let i = 0; i < 5000; i++) {
                    vertices.push(
                        THREE.MathUtils.randFloatSpread(200),
                        THREE.MathUtils.randFloatSpread(200),
                        THREE.MathUtils.randFloatSpread(200)
                    );
                }

                geometry.setAttribute(
                    'position',
                    new THREE.Float32BufferAttribute(
                        vertices,
                        3
                    )
                );

                const material =
                    new THREE.PointsMaterial({
                        color: 0x888888,
                        size: 0.1
                    });

                this.stars = new THREE.Points(
                    geometry,
                    material
                );

                this.scene.add(this.stars);
            }

            addCity() {
                const cityGroup = new THREE.Group();

                const buildingMaterial =
                    new THREE.MeshStandardMaterial({
                        color: 0x050510,
                        roughness: 0.1,
                        metalness: 0.9
                    });

                for (let i = 0; i < 100; i++) {
                    const height =
                        Math.random() * 15 + 2;

                    const geometry =
                        new THREE.BoxGeometry(
                            1,
                            height,
                            1
                        );

                    const building = new THREE.Mesh(
                        geometry,
                        buildingMaterial
                    );

                    building.position.set(
                        THREE.MathUtils.randFloatSpread(60),
                        height / 2 - 5,
                        THREE.MathUtils.randFloat(-20, -10)
                    );

                    building.castShadow = true;
                    building.receiveShadow = true;

                    cityGroup.add(building);
                }

                this.scene.add(cityGroup);
            }

            loadFonts() {
                return new Promise((resolve, reject) => {
                    new FontLoader().load(
                        'https://threejs.org/examples/fonts/helvetiker_bold.typeface.json',

                        font => {
                            this.font = font;
                            this.fontsLoaded = true;

                            resolve();
                        },

                        undefined,
                        reject
                    );
                });
            }

            createDigit(number) {
                const geometry = new TextGeometry(
                    number,
                    {
                        font: this.font,
                        size: 5,
                        height: 0.7,
                        depth: 0.7,
                        curveSegments: 12,
                        bevelEnabled: true,
                        bevelThickness: 0.15,
                        bevelSize: 0.12,
                        bevelOffset: 0,
                        bevelSegments: 5
                    }
                );

                geometry.computeBoundingBox();

                const bounds = geometry.boundingBox;

                geometry.translate(
                    -(bounds.min.x + bounds.max.x) / 2,
                    -(bounds.min.y + bounds.max.y) / 2,
                    -(bounds.min.z + bounds.max.z) / 2
                );

                const material =
                    new THREE.MeshStandardMaterial({
                        color: 0xffd700,
                        emissive: 0xffa500,
                        emissiveIntensity: 0.5,
                        metalness: 1,
                        roughness: 0.1,
                        transparent: true,
                        opacity: 1
                    });

                const mesh = new THREE.Mesh(
                    geometry,
                    material
                );

                mesh.castShadow = true;

                return mesh;
            }

            addText(textString) {
                if (!this.fontsLoaded) return;

                if (this.slideTimeline) {
                    this.slideTimeline.kill();
                    this.slideTimeline = null;
                }

                this.sliding = false;
                this.currentText = textString;

                if (this.textMesh) {
                    this.textMesh.traverse(object => {
                        if (object.isMesh) {
                            object.geometry.dispose();
                            object.material.dispose();
                        }
                    });

                    this.scene.remove(this.textMesh);
                }

                this.textMesh = new THREE.Group();
                this.digits = [];

                const digitSpacing = 4.8;

                for (let i = 0; i < textString.length; i++) {
                    const digit =
                        this.createDigit(textString[i]);

                    digit.position.set(
                        (i - (textString.length - 1) / 2)
                            * digitSpacing,
                        0,
                        0
                    );

                    this.textMesh.add(digit);
                    this.digits.push(digit);
                }

                this.textMesh.position.set(0, 5, 0);
                this.textMesh.rotation.set(0, 0, 0);

                this.scene.add(this.textMesh);

                this.fitText();
            }

            fitText() {
                if (!this.textMesh) return;

                const visibleHeight =
                    2 * 25 * Math.tan(
                        THREE.MathUtils.degToRad(
                            this.camera.fov / 2
                        )
                    );

                const visibleWidth =
                    visibleHeight * this.camera.aspect;

                const scale = Math.min(
                    1,
                    visibleWidth * 0.72 / 19.2,
                    visibleHeight * 0.65 / 5.5
                );

                this.textMesh.scale.setScalar(scale);
            }

            // ========================================
            // 2026 TO 2027 SLIDING ANIMATION
            // ========================================

            slideYear() {
                if (
                    !this.textMesh ||
                    this.digits.length !== 4 ||
                    this.sliding ||
                    this.currentText === '2027'
                ) {
                    return;
                }

                this.sliding = true;

                const group = this.textMesh;
                const oldDigit = this.digits[3];

                group.rotation.set(0, 0, 0);

                const newDigit = this.createDigit('7');
                const slideDistance = 6.5;

                newDigit.position.set(
                    oldDigit.position.x,
                    -slideDistance,
                    oldDigit.position.z
                );

                newDigit.material.opacity = 0;

                group.add(newDigit);

                this.slideTimeline = gsap.timeline({
                    onComplete: () => {
                        group.remove(oldDigit);

                        oldDigit.geometry.dispose();
                        oldDigit.material.dispose();

                        newDigit.position.y = 0;
                        newDigit.material.opacity = 1;

                        this.digits[3] = newDigit;
                        this.currentText = '2027';

                        this.sliding = false;
                        this.slideTimeline = null;
                    }
                });

                this.slideTimeline.to(
                    oldDigit.position,
                    {
                        y: slideDistance,
                        duration: 1.2,
                        ease: 'power3.inOut'
                    },
                    0
                );

                this.slideTimeline.to(
                    newDigit.position,
                    {
                        y: 0,
                        duration: 1.2,
                        ease: 'power3.inOut'
                    },
                    0
                );

                this.slideTimeline.to(
                    oldDigit.material,
                    {
                        opacity: 0,
                        duration: 0.6,
                        ease: 'power2.inOut'
                    },
                    0.3
                );

                this.slideTimeline.to(
                    newDigit.material,
                    {
                        opacity: 1,
                        duration: 0.8,
                        ease: 'power2.out'
                    },
                    0.2
                );
            }

            // ========================================
            // FIREWORKS
            // ========================================

            resetFireworks() {
                clearInterval(this.fireworkInterval);
                clearTimeout(this.fireworkTimeout);

                this.fireworkInterval = null;
                this.fireworkTimeout = null;
                this.celebrationRunning = false;

                this.fireworks.forEach(firework => {
                    this.scene.remove(firework);

                    firework.geometry.dispose();
                    firework.material.dispose();
                });

                this.fireworks = [];
            }

            triggerCelebration() {
                this.slideYear();

                clearInterval(this.fireworkInterval);
                clearTimeout(this.fireworkTimeout);

                this.celebrationRunning = true;

                this.spawnFirework();

                this.fireworkInterval = setInterval(
                    () => this.spawnFirework(),
                    500
                );

                this.fireworkTimeout = setTimeout(() => {
                    clearInterval(this.fireworkInterval);

                    this.fireworkInterval = null;
                    this.fireworkTimeout = null;

                }, 10000);
            }

            spawnFirework() {
                const geometry =
                    new THREE.BufferGeometry();

                const count = 100;

                const positions =
                    new Float32Array(count * 3);

                const velocities =
                    new Float32Array(count * 3);

                const origin = new THREE.Vector3(
                    THREE.MathUtils.randFloatSpread(30),
                    THREE.MathUtils.randFloat(5, 15),
                    THREE.MathUtils.randFloatSpread(10)
                );

                for (let i = 0; i < count; i++) {
                    positions[i * 3] = origin.x;
                    positions[i * 3 + 1] = origin.y;
                    positions[i * 3 + 2] = origin.z;

                    const theta =
                        Math.random() * Math.PI * 2;

                    const phi =
                        Math.acos(2 * Math.random() - 1);

                    const speed =
                        THREE.MathUtils.randFloat(
                            0.05,
                            0.2
                        );

                    velocities[i * 3] =
                        Math.sin(phi) *
                        Math.cos(theta) *
                        speed;

                    velocities[i * 3 + 1] =
                        Math.sin(phi) *
                        Math.sin(theta) *
                        speed;

                    velocities[i * 3 + 2] =
                        Math.cos(phi) * speed;
                }

                geometry.setAttribute(
                    'position',
                    new THREE.BufferAttribute(
                        positions,
                        3
                    )
                );

                const material =
                    new THREE.PointsMaterial({
                        size: 0.2,

                        color: new THREE.Color(
                            Math.random(),
                            Math.random(),
                            Math.random()
                        ),

                        transparent: true,
                        blending: THREE.AdditiveBlending,
                        depthWrite: false
                    });

                const points = new THREE.Points(
                    geometry,
                    material
                );

                points.userData.velocities = velocities;
                points.userData.life = 100;

                this.fireworks.push(points);
                this.scene.add(points);
            }

            onWindowResize() {
                this.camera.aspect =
                    window.innerWidth /
                    window.innerHeight;

                this.camera.updateProjectionMatrix();

                this.renderer.setSize(
                    window.innerWidth,
                    window.innerHeight
                );

                this.fitText();
            }

            onMouseMove(event) {
                if (this.sliding) return;

                const mouseX =
                    (event.clientX / window.innerWidth)
                    * 2 - 1;

                const mouseY =
                    -(event.clientY / window.innerHeight)
                    * 2 + 1;

                if (this.stars) {
                    gsap.to(this.stars.rotation, {
                        x: mouseY * 0.015,
                        z: mouseX * 0.015,
                        duration: 0.8,
                        ease: 'power1.out',
                        overwrite: true
                    });
                }
            }

            animate() {
                requestAnimationFrame(
                    () => this.animate()
                );

                if (this.stars) {
                    this.stars.rotation.y += 0.0001;
                }

                for (
                    let index = this.fireworks.length - 1;
                    index >= 0;
                    index--
                ) {
                    const firework =
                        this.fireworks[index];

                    const positions =
                        firework.geometry.attributes
                            .position.array;

                    const velocities =
                        firework.userData.velocities;

                    for (
                        let i = 0;
                        i < positions.length;
                        i += 3
                    ) {
                        positions[i] += velocities[i];

                        positions[i + 1] +=
                            velocities[i + 1];

                        positions[i + 2] +=
                            velocities[i + 2];

                        velocities[i + 1] -= 0.001;
                    }

                    firework.geometry.attributes
                        .position.needsUpdate = true;

                    firework.material.opacity =
                        firework.userData.life / 100;

                    firework.userData.life--;

                    if (firework.userData.life <= 0) {
                        this.scene.remove(firework);

                        firework.geometry.dispose();
                        firework.material.dispose();

                        this.fireworks.splice(index, 1);
                    }
                }

                // Stop audio when the last firework fades.

                if (
                    this.celebrationRunning &&
                    this.fireworkInterval === null &&
                    this.fireworks.length === 0
                ) {
                    this.celebrationRunning = false;

                    stopFireworkAudio();
                }

                this.renderer.render(
                    this.scene,
                    this.camera
                );
            }
        }

        scene = new Scene(
            document.getElementById('webgl-canvas')
        );

        await scene.ready;

        // The animation waits for the visitor's choice.

        enableWelcomeButtons();

    } catch (error) {
        console.warn(
            '3D scene unavailable:',
            error
        );

        scene = null;

        enableWelcomeButtons();
    }
})();
