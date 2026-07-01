import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import GUI from "https://cdn.jsdelivr.net/npm/lil-gui@0.19/+esm";

// ============================
// ARTIFACT METADATA
// ============================

const artifactMeta = {
    "Vas Yunani": {
        icon: "🏺",
        desc: "Vas keramik khas Yunani kuno dari abad ke-5 SM, dihiasi motif mitologi.",
        guide: "Vas ini ditemukan di reruntuhan Athena pada tahun 1923. Motif hitam-merah pada permukaannya menggambarkan kisah para dewa Olympus, sebuah teknik melukis yang dikenal sebagai red-figure pottery."
    },
    "Patung Mesir": {
        icon: "🗿",
        desc: "Patung dewa Anubis dari Mesir Kuno, simbol penjaga dunia bawah.",
        guide: "Anubis dipuja sebagai penuntun arwah menuju akhirat. Patung ini diukir dari batu basal hitam, melambangkan kesuburan tanah Sungai Nil dan misteri dunia kematian."
    },
    "Perisai Kerajaan": {
        icon: "🛡",
        desc: "Perisai tempur milik kesatria kerajaan abad pertengahan, berlapis baja.",
        guide: "Perisai ini digunakan dalam Perang Salib Ketiga. Lambang singa di permukaannya menandakan keberanian, sementara goresan di tepinya adalah bekas pertempuran sungguhan."
    },
    "Pedang Bersejarah": {
        icon: "⚔",
        desc: "Pedang pusaka dari abad ke-12, ditemukan di reruntuhan benteng kuno.",
        guide: "Ditempa oleh pandai besi legendaris, pedang ini konon pernah dipegang oleh seorang panglima perang. Bilahnya terbuat dari baja Damaskus dengan pola gelombang khas."
    },
    "Guci Kuno": {
        icon: "🏛",
        desc: "Guci tanah liat dari peradaban Mesopotamia, digunakan untuk menyimpan air.",
        guide: "Guci ini berasal dari peradaban Mesopotamia sekitar 2000 SM. Ukiran paku di sisinya merupakan tulisan cuneiform, salah satu sistem tulisan tertua di dunia."
    },
};

const artifactOrder = ["Vas Yunani", "Patung Mesir", "Perisai Kerajaan", "Pedang Bersejarah", "Guci Kuno"];
const visitedSet = new Set();

// ============================
// TOAST HELPER
// ============================

function showToast(msg, duration = 2400) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), duration);
}

// ============================
// LOADING SCREEN
// ============================

let loadedCount = 0;
const totalToLoad = 5;

function onArtifactLoaded() {
    loadedCount++;
    const pct = Math.round((loadedCount / totalToLoad) * 100);
    document.getElementById("loadingBar").style.width = pct + "%";
    const labels = ["Memuat artefak...", "Menyiapkan museum...", "Memasang pencahayaan...", "Hampir selesai...", "Siap!"];
    document.getElementById("loadingText").textContent = labels[Math.min(loadedCount, labels.length - 1)];
    if (loadedCount >= totalToLoad) {
        setTimeout(() => {
            document.getElementById("loadingScreen").classList.add("hidden");
            showToast("🏛  Selamat datang di Digital Museum");
        }, 600);
    }
}

// ============================
// GUI SETUP
// ============================

const gui = new GUI({ title: "✦ KONTROL ARTEFAK" });
gui.domElement.style.top = "80px";

const transform = { posX: 0, posY: 1, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scale: 1 };
const lightData = { intensity: 4, x: 0, y: 10, z: 0 };

const translateFolder = gui.addFolder("⌖  Translasi");
translateFolder.add(transform, "posX", -10, 10, 0.1).name("X");
translateFolder.add(transform, "posY",  -0.5,  8, 0.1).name("Y");
translateFolder.add(transform, "posZ", -10, 10, 0.1).name("Z");
translateFolder.open();

const rotateFolder = gui.addFolder("↻  Rotasi");
rotateFolder.add(transform, "rotX", 0, 360).name("X °");
rotateFolder.add(transform, "rotY", 0, 360).name("Y °");
rotateFolder.add(transform, "rotZ", 0, 360).name("Z °");
rotateFolder.open();

const scaleFolder = gui.addFolder("⤢  Scale");
scaleFolder.add(transform, "scale", 0.2, 4, 0.1).name("Besar");
scaleFolder.open();

const lightFolder = gui.addFolder("💡  Lighting");
lightFolder.add(lightData, "intensity", 0, 10, 0.1).name("Intensitas");
lightFolder.add(lightData, "x", -20, 20, 0.1).name("Posisi X");
lightFolder.add(lightData, "y",   0, 20, 0.1).name("Posisi Y");
lightFolder.add(lightData, "z", -20, 20, 0.1).name("Posisi Z");
lightFolder.open();

gui.add({
    reset() {
        if (selectedObject) {
            selectedObject.position.copy(selectedObject.userData.initialPosition);
            selectedObject.rotation.set(0, 0, 0);
            const s = selectedObject.userData.initialScale;
            selectedObject.scale.set(s, s, s);

            transform.posX = selectedObject.position.x;
            transform.posY = selectedObject.position.y;
            transform.posZ = selectedObject.position.z;
            transform.rotX = 0; transform.rotY = 0; transform.rotZ = 0;
            transform.scale = s;
        } else {
            transform.posX = 0; transform.posY = 1; transform.posZ = 0;
            transform.rotX = 0; transform.rotY = 0; transform.rotZ = 0;
            transform.scale = 1;
        }
        gui.controllersRecursive().forEach(c => c.updateDisplay());
        showToast("↺  Transformasi direset");
    }
}, "reset").name("⟳  Reset Transformasi");

// ============================
// SCENE
// ============================

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb8b0a5);
scene.fog = new THREE.FogExp2(0xb8b0a5, 0.028);

// Day/Night state
let isDayMode = true;

// ============================
// CAMERA
// ============================

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
camera.position.set(0, 6, 14);

// ============================
// RENDERER
// ============================

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
const container = document.getElementById("container");

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;

container.appendChild(renderer.domElement);

// ============================
// ORBIT CONTROLS
// ============================

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 3;
controls.maxDistance = 30;
controls.maxPolarAngle = Math.PI / 2.05;

// ============================
// TEXTURES
// ============================

const textureLoader = new THREE.TextureLoader();

const marble = textureLoader.load("./textures/marble.jpg");
marble.wrapS = marble.wrapT = THREE.RepeatWrapping;
marble.repeat.set(6, 6);

const wallTexture = textureLoader.load("./textures/wall.jpg");
wallTexture.wrapS = wallTexture.wrapT = THREE.RepeatWrapping;
wallTexture.repeat.set(4, 2);

const ceilingTexture = textureLoader.load("./textures/ceiling.jpg");
ceilingTexture.wrapS = ceilingTexture.wrapT = THREE.RepeatWrapping;
ceilingTexture.repeat.set(4, 4);

// ============================
// FLOOR
// ============================

const floorMat = new THREE.MeshStandardMaterial({ map: marble, roughness: 0.22, metalness: 0.06 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// ============================
// WALLS
// ============================

const wallMat = new THREE.MeshStandardMaterial({ map: wallTexture, roughness: 0.8 });

function addWall(x, z, ry) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(30, 8, 0.3), wallMat);
    mesh.position.set(x, 4, z);
    mesh.rotation.y = ry;
    mesh.receiveShadow = mesh.castShadow = true;
    scene.add(mesh);
}

addWall(0, -15, 0);
addWall(-15, 0, Math.PI / 2);
addWall(15, 0, Math.PI / 2);

// ============================
// PILLARS
// ============================

const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf2ede4, roughness: 0.5, metalness: 0.0 });

function addPillar(x, z) {
    const geo = new THREE.CylinderGeometry(0.35, 0.4, 8, 32);
    const mesh = new THREE.Mesh(geo, pillarMat);
    mesh.position.set(x, 4, z);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);

    const capGeo = new THREE.BoxGeometry(1.1, 0.3, 1.1);
    const cap = new THREE.Mesh(capGeo, pillarMat);
    cap.position.set(x, 8.15, z);
    cap.castShadow = true;
    scene.add(cap);
}

addPillar(-13, -13); addPillar(13, -13);
addPillar(-13,  13); addPillar(13,  13);

// ============================
// CEILING
// ============================

const roof = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({ map: ceilingTexture, side: THREE.DoubleSide, roughness: 0.9 })
);
roof.rotation.x = Math.PI / 2;
roof.position.y = 8;
scene.add(roof);

// ============================
// PEDESTALS
// ============================

const pedestalMat = new THREE.MeshStandardMaterial({ map: marble, roughness: 0.3, metalness: 0.04 });
const artifactPositions = [[-8,-5],[0,-5],[8,-5],[-4,6],[4,6]];

// Height of the flat surface artifacts should rest on (top plate center 1.0 + half its height 0.06)
const PEDESTAL_TOP_Y = 1.06;

function addPedestal(x, z) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.1, 0.15, 32), pedestalMat);
    base.position.set(x, 0.075, z);
    base.castShadow = base.receiveShadow = true;
    scene.add(base);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 0.8, 32), pedestalMat);
    shaft.position.set(x, 0.55, z);
    shaft.castShadow = shaft.receiveShadow = true;
    scene.add(shaft);

    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.85, 0.12, 32), pedestalMat);
    top.position.set(x, 1.0, z);
    top.castShadow = top.receiveShadow = true;
    scene.add(top);
}

artifactPositions.forEach(([x, z]) => addPedestal(x, z));

// ============================
// CEILING LAMP GLOWS
// ============================

function addCeilingLamp(x, z) {
    const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xfff5c0 })
    );
    sphere.position.set(x, 7.6, z);
    scene.add(sphere);

    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.02, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0xffe88a, transparent: true, opacity: 0.35 })
    );
    ring.position.set(x, 7.6, z);
    ring.rotation.x = Math.PI / 2;
    scene.add(ring);
}

artifactPositions.forEach(([x, z]) => addCeilingLamp(x, z));

// ============================
// LIGHTING
// ============================

const ambient = new THREE.AmbientLight(0xfff8f0, 0.55);
scene.add(ambient);

const pointLight = new THREE.PointLight(0xffffff, lightData.intensity);
pointLight.decay = 2;
pointLight.distance = 40;
pointLight.position.set(0, 10, 0);
pointLight.castShadow = true;
pointLight.shadow.mapSize.set(1024, 1024);
scene.add(pointLight);

const helper = new THREE.PointLightHelper(pointLight, 0.35);
scene.add(helper);

const allSpots = [];

function addSpot(x, z) {
    const spot = new THREE.SpotLight(0xfff8e8, 10);
    spot.position.set(x, 6.5, z);
    spot.angle = Math.PI / 7;
    spot.penumbra = 0.5;
    spot.decay = 2;
    spot.distance = 14;
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.target.position.set(x, 1, z);
    scene.add(spot);
    scene.add(spot.target);
    allSpots.push(spot);
}

artifactPositions.forEach(([x, z]) => addSpot(x, z));

const allLamps = [];

function addLamp(x, z) {
    const l = new THREE.PointLight(0xffe0a0, 1.8, 7);
    l.position.set(x, 2, z);
    scene.add(l);
    allLamps.push(l);
}

artifactPositions.forEach(([x, z]) => addLamp(x, z));

// ============================
// GRID & AXES
// ============================

const grid = new THREE.GridHelper(30, 30, 0x555544, 0x444433);
grid.material.transparent = true;
grid.material.opacity = 0.12;
scene.add(grid);

const axes = new THREE.AxesHelper(5);
scene.add(axes);

// ============================
// AMBIENT DUST PARTICLES
// ============================

const dustCount = 220;
const dustGeo = new THREE.BufferGeometry();
const dustPositions = new Float32Array(dustCount * 3);
const dustSpeeds = new Float32Array(dustCount);

for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3]     = (Math.random() - 0.5) * 28;
    dustPositions[i * 3 + 1] = Math.random() * 7.5;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 28;
    dustSpeeds[i] = 0.05 + Math.random() * 0.1;
}

dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));

const dustMat = new THREE.PointsMaterial({
    color: 0xffe9b0,
    size: 0.035,
    transparent: true,
    opacity: 0.45,
    sizeAttenuation: true,
    depthWrite: false,
});

const dustPoints = new THREE.Points(dustGeo, dustMat);
scene.add(dustPoints);

// ============================
// SELECTION OUTLINE
// ============================

let outlineMesh = null;

function attachOutline(obj) {
    removeOutline();
    const bbox = new THREE.Box3().setFromObject(obj);
    const size = bbox.getSize(new THREE.Vector3());
    const center = bbox.getCenter(new THREE.Vector3());
    const r = Math.max(size.x, size.z) * 0.55 + 0.12;
    const geo = new THREE.TorusGeometry(r, 0.025, 8, 64);
    const mat = new THREE.MeshBasicMaterial({ color: 0xE8C96A, transparent: true, opacity: 0.75 });
    outlineMesh = new THREE.Mesh(geo, mat);
    outlineMesh.position.copy(center);
    outlineMesh.position.y = 1.05;
    outlineMesh.rotation.x = Math.PI / 2;
    scene.add(outlineMesh);
}

function removeOutline() {
    if (outlineMesh) { scene.remove(outlineMesh); outlineMesh = null; }
}

// ============================
// ARTIFACT LOADING
// ============================

const loader = new GLTFLoader();
const museumObjects = [];
let selectedObject = null;

const artifactConfigs = [
    { path: "./models/vase.glb",    name: "Vas Yunani",        x: -8, z: -5, scale: 1.3 },
    { path: "./models/statue.glb",  name: "Patung Mesir",      x:  0, z: -5, scale: 1.2 },
    { path: "./models/shield.glb",  name: "Perisai Kerajaan",  x:  8, z: -5, scale: 1.3 },
    { path: "./models/sword.glb",   name: "Pedang Bersejarah", x: -4, z:  6, scale: 1.3 },
    { path: "./models/pottery.glb", name: "Guci Kuno",         x:  4, z:  6, scale: 1.2 },
];

function loadArtifact({ path, name, x, z, scale }) {
    loader.load(path, (gltf) => {
        const model = gltf.scene;

        // Apply scale first, since bounding box must reflect final size
        model.scale.set(scale, scale, scale);

        // Center the model on X/Z and rest its lowest point on the pedestal top.
        // This works regardless of where the GLB's own origin/pivot is.
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const minY = box.min.y;

        // Shift model so its horizontal center is at (x, z) and its base sits on PEDESTAL_TOP_Y
        model.position.x = x - center.x;
        model.position.z = z - center.z;
        model.position.y = PEDESTAL_TOP_Y - minY;

        model.userData.initialPosition = model.position.clone();
        model.userData.initialScale = scale;
        model.name = name;
        model.userData.name = name;

        model.traverse(child => {
            if (child.isMesh) child.castShadow = child.receiveShadow = true;
            child.userData.root = model;
        });

        scene.add(model);
        museumObjects.push(model);
        onArtifactLoaded();
        buildArtifactList();
    }, undefined, () => {
        onArtifactLoaded();
        buildArtifactList();
    });
}

artifactConfigs.forEach(loadArtifact);

// ============================
// SIDEBAR ARTIFACT LIST
// ============================

function buildArtifactList() {
    const listEl = document.getElementById("artifactList");
    listEl.innerHTML = "";
    museumObjects.forEach(obj => {
        const meta = artifactMeta[obj.name] || { icon: "🏛" };
        const item = document.createElement("div");
        item.className = "artifact-item" + (obj === selectedObject ? " active" : "");
        item.dataset.name = obj.name;
        item.innerHTML = `
            <span class="ai-icon">${meta.icon}</span>
            <span class="ai-name">${obj.name}</span>
            ${visitedSet.has(obj.name) ? '<span class="ai-visited">✓</span>' : ''}
            <span class="ai-dot"></span>
        `;
        item.addEventListener("click", () => selectObject(obj));
        listEl.appendChild(item);
    });
}

// ============================
// PROGRESS TRACKER
// ============================

function updateProgress() {
    const count = visitedSet.size;
    document.getElementById("visitedCount").textContent = count;
    document.getElementById("visitProgress").style.width = (count / totalToLoad) * 100 + "%";

    if (count === totalToLoad && !achievementShown) {
        achievementShown = true;
        setTimeout(() => {
            document.getElementById("achievementModal").classList.add("show");
        }, 700);
    }
}
let achievementShown = false;

document.getElementById("closeAchievement").addEventListener("click", () => {
    document.getElementById("achievementModal").classList.remove("show");
});

// ============================
// TYPEWRITER GUIDE TEXT
// ============================

let typewriterTimer = null;

function typewriterEffect(text) {
    const guideTextEl = document.getElementById("guideText");
    const guideBox = document.getElementById("guideBox");
    guideBox.style.display = "block";
    clearInterval(typewriterTimer);
    guideTextEl.innerHTML = '<span class="cursor-blink"></span>';

    let i = 0;
    typewriterTimer = setInterval(() => {
        i++;
        guideTextEl.innerHTML = text.slice(0, i) + '<span class="cursor-blink"></span>';
        if (i >= text.length) clearInterval(typewriterTimer);
    }, 18);
}

// ============================
// OBJECT SELECTION
// ============================

function selectObject(root) {
    if (selectedObject === root) return;
    selectedObject = root;

    const meta = artifactMeta[root.name] || { icon: "🏛", desc: "Artefak museum pilihan.", guide: "" };

    document.getElementById("labelIcon").textContent = meta.icon;
    document.getElementById("objectName").textContent = root.name;

    document.getElementById("artifactIcon").textContent = meta.icon;
    document.getElementById("objectNameSidebar").textContent = root.name;
    document.getElementById("artifactDesc").textContent = meta.desc;
    document.getElementById("cardActions").style.display = "block";

    typewriterEffect(meta.guide || "");

    transform.posX = root.position.x;
    transform.posY = root.position.y;
    transform.posZ = root.position.z;
    transform.scale = root.scale.x;
    transform.rotX = THREE.MathUtils.radToDeg(root.rotation.x);
    transform.rotY = THREE.MathUtils.radToDeg(root.rotation.y);
    transform.rotZ = THREE.MathUtils.radToDeg(root.rotation.z);
    gui.controllersRecursive().forEach(c => c.updateDisplay());

    attachOutline(root);
    buildArtifactList();

    visitedSet.add(root.name);
    updateProgress();

    showToast(`${meta.icon}  ${root.name} dipilih`);
}

function deselectObject() {
    selectedObject = null;
    removeOutline();
    document.getElementById("objectName").textContent = "Belum memilih objek";
    document.getElementById("objectNameSidebar").textContent = "Belum ada pilihan";
    document.getElementById("artifactIcon").textContent = "🏺";
    document.getElementById("artifactDesc").textContent = "Klik artefak di museum untuk melihat detail dan mengontrol transformasinya.";
    document.getElementById("labelIcon").textContent = "🏺";
    document.getElementById("guideBox").style.display = "none";
    document.getElementById("cardActions").style.display = "none";
    clearInterval(typewriterTimer);
    buildArtifactList();
}

function selectByIndex(idx) {
    if (museumObjects.length === 0) return;
    const wrapped = ((idx % museumObjects.length) + museumObjects.length) % museumObjects.length;
    selectObject(museumObjects[wrapped]);
}

function currentIndex() {
    if (!selectedObject) return -1;
    return museumObjects.indexOf(selectedObject);
}

// ============================
// RAYCASTER / CLICK
// ============================

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

renderer.domElement.addEventListener("click", (event) => {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width)  *  2 - 1;
    mouse.y = -((event.clientY - rect.top)  / rect.height) *  2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(museumObjects, true);

    if (hits.length > 0) {
        const root = hits[0].object.userData.root;
        if (root) selectObject(root);
    } else {
        deselectObject();
    }
});

// ============================
// LABEL NAV BUTTONS
// ============================

document.getElementById("navPrev").addEventListener("click", () => selectByIndex(currentIndex() - 1 < 0 ? museumObjects.length - 1 : currentIndex() - 1));
document.getElementById("navNext").addEventListener("click", () => selectByIndex(currentIndex() + 1));

// ============================
// SEARCH
// ============================

const searchInput = document.getElementById("searchInput");
const searchResults = document.getElementById("searchResults");

searchInput.addEventListener("input", () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) { searchResults.classList.remove("show"); return; }

    const matches = museumObjects.filter(o => o.name.toLowerCase().includes(q) ||
        (artifactMeta[o.name]?.desc || "").toLowerCase().includes(q));

    searchResults.innerHTML = "";
    if (matches.length === 0) {
        searchResults.innerHTML = '<div class="search-result-empty">Tidak ditemukan</div>';
    } else {
        matches.forEach(obj => {
            const meta = artifactMeta[obj.name];
            const item = document.createElement("div");
            item.className = "search-result-item";
            item.innerHTML = `<span class="sr-icon">${meta.icon}</span><span>${obj.name}</span>`;
            item.addEventListener("click", () => {
                selectObject(obj);
                searchInput.value = "";
                searchResults.classList.remove("show");
            });
            searchResults.appendChild(item);
        });
    }
    searchResults.classList.add("show");
});

document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-wrap")) searchResults.classList.remove("show");
});

// ============================
// HEADER TOGGLE BUTTONS
// ============================

document.getElementById("btnGrid").addEventListener("click", (e) => {
    grid.visible = !grid.visible;
    e.currentTarget.classList.toggle("active", !grid.visible);
    showToast(grid.visible ? "⊞  Grid ditampilkan" : "⊞  Grid disembunyikan");
});

document.getElementById("btnAxes").addEventListener("click", (e) => {
    axes.visible = !axes.visible;
    helper.visible = !helper.visible;
    e.currentTarget.classList.toggle("active", !axes.visible);
    showToast(axes.visible ? "⌖  Axes ditampilkan" : "⌖  Axes disembunyikan");
});

document.getElementById("btnFullscreen").addEventListener("click", () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
        showToast("⛶  Mode layar penuh");
    } else {
        document.exitFullscreen();
    }
});

document.getElementById("btnHelp").addEventListener("click", () => {
    document.getElementById("shortcutsPanel").classList.add("show");
});
document.getElementById("closeShortcuts").addEventListener("click", () => {
    document.getElementById("shortcutsPanel").classList.remove("show");
});

// ============================
// DAY / NIGHT MODE
// ============================

function setDayNight(day) {
    isDayMode = day;
    const btn = document.getElementById("btnDayNight");
    btn.textContent = day ? "☀" : "☾";
    btn.classList.toggle("active", !day);

    if (day) {
        scene.background.set(0xb8b0a5);
        scene.fog.color.set(0xb8b0a5);
        ambient.intensity = 0.55;
        ambient.color.set(0xfff8f0);
        allSpots.forEach(s => s.intensity = 10);
        allLamps.forEach(l => l.intensity = 1.8);
        showToast("☀  Mode siang diaktifkan");
    } else {
        scene.background.set(0x0a0a14);
        scene.fog.color.set(0x0a0a14);
        ambient.intensity = 0.12;
        ambient.color.set(0x3a4a8a);
        allSpots.forEach(s => s.intensity = 16);
        allLamps.forEach(l => l.intensity = 2.6);
        showToast("☾  Mode malam diaktifkan");
    }
}

document.getElementById("btnDayNight").addEventListener("click", () => setDayNight(!isDayMode));

// ============================
// AUTO TOUR MODE
// ============================

let tourActive = false;
let tourIndex = 0;
let tourTimer = null;

function startTour() {
    if (museumObjects.length === 0) return;
    tourActive = true;
    tourIndex = 0;
    document.getElementById("tourBanner").classList.add("show");
    document.getElementById("btnTour").classList.add("active");
    document.getElementById("btnTour").textContent = "■";
    controls.autoRotate = false;
    runTourStep();
}

function stopTour() {
    tourActive = false;
    clearTimeout(tourTimer);
    document.getElementById("tourBanner").classList.remove("show");
    document.getElementById("btnTour").classList.remove("active");
    document.getElementById("btnTour").textContent = "▶";
}

function runTourStep() {
    if (!tourActive) return;
    const obj = museumObjects[tourIndex % museumObjects.length];
    selectObject(obj);

    // Move camera to a nice viewing angle near the object
    const targetCamPos = new THREE.Vector3(
        obj.position.x + 3.2,
        3.4,
        obj.position.z + 4.2
    );
    animateCameraTo(targetCamPos, obj.position);

    tourIndex++;
    tourTimer = setTimeout(runTourStep, 6000);
}

function animateCameraTo(pos, lookAt) {
    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const duration = 1400;
    const startTime = performance.now();

    function step(now) {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
        camera.position.lerpVectors(startPos, pos, ease);
        controls.target.lerpVectors(startTarget, lookAt, ease);
        if (t < 1 && tourActive) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}

document.getElementById("btnTour").addEventListener("click", () => tourActive ? stopTour() : startTour());
document.getElementById("btnStopTour").addEventListener("click", stopTour);

// ============================
// SCREENSHOT
// ============================

function takeScreenshot() {
    renderer.render(scene, camera);
    const flashEl = document.createElement("div");
    flashEl.id = "screenshotFlash";
    document.body.appendChild(flashEl);
    requestAnimationFrame(() => {
        flashEl.classList.add("flash");
        setTimeout(() => { flashEl.style.opacity = "0"; }, 60);
        setTimeout(() => flashEl.remove(), 300);
    });

    const link = document.createElement("a");
    const name = selectedObject ? selectedObject.name.replace(/\s+/g, "_") : "digital_museum";
    link.download = `${name}_${Date.now()}.png`;
    link.href = renderer.domElement.toDataURL("image/png");
    link.click();
    showToast("📷  Screenshot disimpan");
}

document.getElementById("btnScreenshot").addEventListener("click", takeScreenshot);
document.getElementById("btnArtifactShot").addEventListener("click", takeScreenshot);

// ============================
// KEYBOARD SHORTCUTS
// ============================

window.addEventListener("keydown", (e) => {
    if (document.activeElement === searchInput) {
        if (e.key === "Escape") searchInput.blur();
        return;
    }

    switch (e.key) {
        case "ArrowRight":
            selectByIndex(currentIndex() + 1);
            break;
        case "ArrowLeft":
            selectByIndex(currentIndex() - 1 < 0 ? museumObjects.length - 1 : currentIndex() - 1);
            break;
        case "Escape":
            deselectObject();
            document.getElementById("shortcutsPanel").classList.remove("show");
            document.getElementById("achievementModal").classList.remove("show");
            if (tourActive) stopTour();
            break;
        case "t": case "T":
            tourActive ? stopTour() : startTour();
            break;
        case "n": case "N":
            setDayNight(!isDayMode);
            break;
        case "g": case "G":
            document.getElementById("btnGrid").click();
            break;
        case "s": case "S":
            takeScreenshot();
            break;
        case "/":
            e.preventDefault();
            searchInput.focus();
            break;
        case "?":
            document.getElementById("shortcutsPanel").classList.toggle("show");
            break;
    }
});

// ============================
// MINIMAP
// ============================

const minimapCanvas = document.getElementById("minimapCanvas");
const mmCtx = minimapCanvas.getContext("2d");

function drawMinimap() {
    const W = minimapCanvas.width, H = minimapCanvas.height;
    mmCtx.clearRect(0, 0, W, H);

    // Background
    mmCtx.fillStyle = "rgba(255,255,255,0.02)";
    mmCtx.fillRect(0, 0, W, H);

    // Room boundary (world is roughly -15..15)
    const worldSize = 30;
    const scale = (W - 20) / worldSize;
    const toMM = (x, z) => [W/2 + x * scale, H/2 + z * scale];

    mmCtx.strokeStyle = "rgba(232,201,106,0.25)";
    mmCtx.lineWidth = 1;
    mmCtx.strokeRect(10, 10, W - 20, H - 20);

    // Artifact dots
    museumObjects.forEach(obj => {
        const [mx, mz] = toMM(obj.position.x, obj.position.z);
        mmCtx.beginPath();
        mmCtx.arc(mx, mz, obj === selectedObject ? 5 : 3.5, 0, Math.PI * 2);
        mmCtx.fillStyle = obj === selectedObject ? "#E8C96A" : (visitedSet.has(obj.name) ? "#8fcf8f" : "rgba(255,255,255,0.35)");
        mmCtx.fill();
        if (obj === selectedObject) {
            mmCtx.strokeStyle = "rgba(232,201,106,0.5)";
            mmCtx.lineWidth = 1.5;
            mmCtx.beginPath();
            mmCtx.arc(mx, mz, 8, 0, Math.PI * 2);
            mmCtx.stroke();
        }
    });

    // Camera position + direction
    const [cx, cz] = toMM(camera.position.x, camera.position.z);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const angle = Math.atan2(dir.x, dir.z);

    mmCtx.save();
    mmCtx.translate(cx, cz);
    mmCtx.rotate(angle);
    mmCtx.beginPath();
    mmCtx.moveTo(0, -7);
    mmCtx.lineTo(-4, 5);
    mmCtx.lineTo(4, 5);
    mmCtx.closePath();
    mmCtx.fillStyle = "#7eb8ff";
    mmCtx.fill();
    mmCtx.restore();
}

// ============================
// RESIZE
// ============================

window.addEventListener("resize", () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
});

// ============================
// FPS COUNTER
// ============================

let frameCount = 0;
let lastFpsUpdate = performance.now();

function updateFps(now) {
    frameCount++;
    if (now - lastFpsUpdate >= 1000) {
        document.getElementById("fpsCounter").textContent = `${frameCount} FPS`;
        frameCount = 0;
        lastFpsUpdate = now;
    }
}

// ============================
// ANIMATE
// ============================

const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    clock.getDelta();

    controls.update();

    // Idle rotation for unselected objects
    museumObjects.forEach(obj => {
        if (obj !== selectedObject) obj.rotation.y += 0.004;
    });

    // Pulse outline ring
    if (outlineMesh) {
        outlineMesh.material.opacity = 0.5 + 0.25 * Math.sin(clock.elapsedTime * 3);
    }

    // Dust particle drift
    const posAttr = dustGeo.attributes.position;
    for (let i = 0; i < dustCount; i++) {
        let y = posAttr.getY(i) + dustSpeeds[i] * 0.01;
        if (y > 7.8) y = 0;
        posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;

    // Apply transform to selected
    if (selectedObject) {
        selectedObject.position.set(transform.posX, transform.posY, transform.posZ);
        selectedObject.rotation.set(
            THREE.MathUtils.degToRad(transform.rotX),
            THREE.MathUtils.degToRad(transform.rotY),
            THREE.MathUtils.degToRad(transform.rotZ)
        );
        selectedObject.scale.setScalar(transform.scale);

        if (outlineMesh) {
            outlineMesh.position.x = selectedObject.position.x;
            outlineMesh.position.z = selectedObject.position.z;
            outlineMesh.position.y = selectedObject.position.y + 0.05;
        }

        const p = selectedObject.position;
        document.getElementById("posX").textContent = p.x.toFixed(2);
        document.getElementById("posY").textContent = p.y.toFixed(2);
        document.getElementById("posZ").textContent = p.z.toFixed(2);
        document.getElementById("rotX").textContent = Math.round(transform.rotX) + "°";
        document.getElementById("rotY").textContent = Math.round(transform.rotY) + "°";
        document.getElementById("rotZ").textContent = Math.round(transform.rotZ) + "°";

        const scaleN = transform.scale;
        document.getElementById("scaleVal").textContent = scaleN.toFixed(2) + "×";
        const scalePct = ((scaleN - 0.2) / (4 - 0.2)) * 100;
        document.getElementById("scaleFill").style.width = Math.min(100, scalePct) + "%";

        document.getElementById("position").textContent = `${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}`;
        document.getElementById("rotation").textContent = `${Math.round(transform.rotX)}°, ${Math.round(transform.rotY)}°, ${Math.round(transform.rotZ)}°`;
        document.getElementById("scale").textContent = scaleN.toFixed(2);
    }

    // Update lighting (only point light follows GUI; day/night handled separately)
    pointLight.intensity = lightData.intensity;
    pointLight.position.set(lightData.x, lightData.y, lightData.z);

    const lightPct = (lightData.intensity / 10) * 100;
    document.getElementById("lightFill").style.width = lightPct + "%";
    const bulb = document.getElementById("lightBulb");
    bulb.classList.toggle("on", lightData.intensity > 1);

    drawMinimap();
    updateFps(now);

    renderer.render(scene, camera);
}

animate();