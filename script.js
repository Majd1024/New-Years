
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

let muted = false;
let audioEnabled = false;
let audioContext = null;
let audioSources = [];
let scene = null;
let celebrated = false;
let countdownFrame = null;
let fireworksActive = false;
let fallbackAudioTimer = null;

muteBtn.textContent = 'Enable Audio';

function updateAudioButton() {
    muteBtn.textContent = !audioEnabled
        ? 'Enable Audio'
        : muted
            ? 'Audio: OFF'
            : 'Audio: ON';
}

async function unlockAudio() {
    try {
        if (!audioContext) {
            const AudioContextClass =
                window.AudioContext ||
                window.webkitAudioContext;

            if (AudioContextClass) {
                audioContext = new AudioContextClass();

                audioSources = Object.values(sounds).map(audio => {
                    const source =
                        audioContext.createMediaElementSource(audio);

                    source.connect(audioContext.destination);

                    return source;
                });
            }
        }

        if (audioContext &&
            audioContext.state !== 'running') {
            await audioContext.resume();
        }

        audioEnabled = true;
        muted = false;

        Object.values(sounds).forEach(audio => {
            audio.muted = false;
        });

        if (fireworksActive) {
            await sounds.midnight.play();
        } else {
            sounds.tick.currentTime = 0;
            await sounds.tick.play();
        }

        updateAudioButton();

    } catch (error) {
        audioEnabled = false;
        updateAudioButton();

        console.warn('Audio activation failed:', error);
    }
}

function play(name) {
    if (!audioEnabled || muted) return;

    const audio = sounds[name];

    audio.currentTime = 0;

    audio.play().catch(error => {
        console.warn('Audio playback failed:', error);

        audioEnabled = false;
        updateAudioButton();
    });
}

function startFireworkAudio() {
    fireworksActive = true;

    sounds.midnight.loop = true;
    sounds.midnight.currentTime = 0;

    if (audioEnabled && !muted) {
        sounds.midnight.play().catch(error => {
            audioEnabled = false;
            updateAudioButton();

            console.warn(error);
        });
    }
}

function stopFireworkAudio() {
    fireworksActive = false;

    sounds.midnight.pause();
    sounds.midnight.currentTime = 0;

    clearTimeout(fallbackAudioTimer);
}

muteBtn.onclick = async () => {
    if (!audioEnabled) {
        await unlockAudio();
        return;
    }

    muted = !muted;

    Object.values(sounds).forEach(audio => {
        audio.muted = muted;
    });

    updateAudioButton();

    if (muted) {
        sounds.tick.pause();
        sounds.midnight.pause();

    } else {
        if (audioContext &&
            audioContext.state !== 'running') {
            await audioContext.resume();
        }

        if (fireworksActive) {
            sounds.midnight.play().catch(() => {
                audioEnabled = false;
                updateAudioButton();
            });

        } else if (!celebrated) {
            play('tick');
        }
    }
};

function countdown() {
    cancelAnimationFrame(countdownFrame);

    stopFireworkAudio();

    sounds.tick.pause();
    sounds.tick.currentTime = 0;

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

    let last = 0;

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

replay.onclick = async () => {
    if (!audioEnabled) {
        await unlockAudio();
    }

    countdown();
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

        countdown();

    } catch (error) {
        console.warn(
            '3D scene unavailable:',
            error
        );

        countdown();
    }
})();
