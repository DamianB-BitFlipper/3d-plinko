import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// --- Configuration ---
const CONFIG = {
  rows: 18,          // 18 layers
  pegGap: 1.5,       // Distance between pegs
  pegRadius: 0.15,   // Size of pegs
  ballRadius: 0.25,  // Size of ball
  startY: 15,        // Adjusted startY for 18 rows
  gravity: -20,      // Gravity
  colors: {
    background: 0x111111,
    peg: 0x444444,
    ball: 0xff00cc,
    floor: 0x222222,
    bucketLines: 0x3333ff
  }
};

// --- State ---
let balance = 1000;
const balls = []; // Array to track active balls
const pegLayers = []; // Store peg positions by layer

// --- UI Elements ---
const ui = {
  balance: document.getElementById('balance'),
  lastWin: document.getElementById('last-win'),
  lastMult: document.getElementById('last-mult'),
  betInput: document.getElementById('bet-amount'),
  dropBtn: document.getElementById('drop-btn'),
  addBalanceBtn: document.getElementById('add-balance-btn'),
  addAmountInput: document.getElementById('add-amount'),
  historyWheel: document.getElementById('history-wheel')
};

// History State
const history = [];

function updateHistory(mult) {
  history.unshift(parseFloat(mult.toFixed(2)));
  if (history.length > 5) history.pop();
  
  ui.historyWheel.innerHTML = '';
  
  for (let i = 0; i < 5; i++) {
    const div = document.createElement('div');
    div.className = 'history-item';
    
    if (i < history.length) {
      const val = history[i];
      div.innerText = val + 'x';
      
      if (val < 1) div.classList.add('win-low');
      else if (val < 10) div.classList.add('win-med');
      else div.classList.add('win-high');
      
      if (i === 0) div.classList.add('new');
    } else {
      div.innerText = '-';
      div.classList.add('empty');
    }
    
    ui.historyWheel.appendChild(div);
  }
}

// --- Scene Setup ---
const gameContainer = document.getElementById('game-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.colors.background);
scene.fog = new THREE.Fog(CONFIG.colors.background, 100, 300);

const camera = new THREE.PerspectiveCamera(60, gameContainer.clientWidth / gameContainer.clientHeight, 0.1, 1000);
camera.position.set(-15, 25, 45); // Moved back and up
camera.lookAt(-5, -10, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(gameContainer.clientWidth, gameContainer.clientHeight);
renderer.shadowMap.enabled = true;
gameContainer.appendChild(renderer.domElement);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.target.set(-5, -10, 0);

// Lights
const ambientLight = new THREE.AmbientLight(0xffffff, 1.5); // Increased intensity
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 2.0); // Increased intensity
dirLight.position.set(50, 100, 50); // Moved further back/up
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048; // Better shadow resolution
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.top = 100; // Expanded shadow camera coverage
dirLight.shadow.camera.bottom = -100;
dirLight.shadow.camera.left = -100;
dirLight.shadow.camera.right = 100;
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 500;
scene.add(dirLight);

const pointLight = new THREE.PointLight(0xff00cc, 1.0, 50); // Increased intensity and range
pointLight.position.set(0, 20, 0);
scene.add(pointLight);

// Add Hemisphere Light for better fill
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
scene.add(hemiLight);

// --- Physics Setup ---
const world = new CANNON.World();
world.gravity.set(0, CONFIG.gravity, 0);
// Use SAPBroadphase for better performance with many bodies
world.broadphase = new CANNON.SAPBroadphase(world);
world.solver.iterations = 20;

// Materials
const pegMaterial = new CANNON.Material('peg');
const ballMaterial = new CANNON.Material('ball');
const floorMaterial = new CANNON.Material('floor');

const ballPegContact = new CANNON.ContactMaterial(ballMaterial, pegMaterial, {
  friction: 0.2,
  restitution: 0.3
});
world.addContactMaterial(ballPegContact);

const ballFloorContact = new CANNON.ContactMaterial(ballMaterial, floorMaterial, {
  friction: 100.0, // Extreme friction
  restitution: 0.0 // No bounce
});
world.addContactMaterial(ballFloorContact);

// --- Game Objects ---

// 1. Pegs (The Pyramid) - Optimized with InstancedMesh
const pegGeo = new THREE.CylinderGeometry(CONFIG.pegRadius, CONFIG.pegRadius, 0.5, 8);
// Use white color for material so instance colors (multiply) work correctly
const pegMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.6 });

// Calculate total pegs
let totalPegs = 0;
for (let i = 0; i < CONFIG.rows; i++) {
  const cols = 3 + i;
  totalPegs += cols * cols;
}

const pegInstancedMesh = new THREE.InstancedMesh(pegGeo, pegMat, totalPegs);
pegInstancedMesh.castShadow = true;
pegInstancedMesh.receiveShadow = true;
scene.add(pegInstancedMesh);

const dummy = new THREE.Object3D();
let pegIndex = 0;

for (let i = 0; i < CONFIG.rows; i++) {
  const y = CONFIG.startY - i * CONFIG.pegGap;
  const cols = 3 + i; 
  const offset = (cols - 1) * CONFIG.pegGap / 2;
  
  const layerPegs = []; // Store positions for this layer

  for (let r = 0; r < cols; r++) {
    for (let c = 0; c < cols; c++) {
      let x = c * CONFIG.pegGap - offset;
      let z = r * CONFIG.pegGap - offset;
      
      if (i % 2 !== 0) {
        x += CONFIG.pegGap / 2;
        z += CONFIG.pegGap / 2;
      }
      
      const pos = new THREE.Vector3(x, y, z);
      const currentIndex = pegIndex++;
      layerPegs.push({ pos, index: currentIndex });

      // Visual Peg (Instance)
      dummy.position.copy(pos);
      dummy.updateMatrix();
      pegInstancedMesh.setMatrixAt(currentIndex, dummy.matrix);
      pegInstancedMesh.setColorAt(currentIndex, new THREE.Color(CONFIG.colors.peg));

      // Physics Peg
      // We still need physics bodies for collision, but SAPBroadphase handles them better.
      const pegPhysShape = new CANNON.Sphere(CONFIG.pegRadius); 
      const pegBody = new CANNON.Body({
        mass: 0,
        material: pegMaterial,
        position: new CANNON.Vec3(x, y, z)
      });
      pegBody.addShape(pegPhysShape);
      pegBody.isPeg = true;
      world.addBody(pegBody);
    }
  }
  pegLayers.push(layerPegs);
}
pegInstancedMesh.instanceMatrix.needsUpdate = true;
pegInstancedMesh.instanceColor.needsUpdate = true; // Ensure colors are applied

// 2. Floor / Buckets
// Last row is at index (rows-1). Y = startY - (rows-1)*pegGap.
// We want floor one gap below that.
const floorY = CONFIG.startY - (CONFIG.rows - 1) * CONFIG.pegGap - CONFIG.pegGap;
const floorSize = 50;

// Visual Floor
const floorGeo = new THREE.PlaneGeometry(floorSize, floorSize);
const floorMat = new THREE.MeshStandardMaterial({ 
  color: CONFIG.colors.floor, 
  roughness: 0.8,
  side: THREE.DoubleSide
});
const floorMesh = new THREE.Mesh(floorGeo, floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.position.y = floorY;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

// Physics Floor
const floorShape = new CANNON.Plane();
const floorBody = new CANNON.Body({
  mass: 0,
  material: floorMaterial
});
floorBody.addShape(floorShape);
floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
floorBody.position.set(0, floorY, 0);
world.addBody(floorBody);

// 3. Buckets (Square Zones)
const bucketCount = 8;
const horizontalStep = CONFIG.pegGap * 0.6;
const maxDist = CONFIG.rows * horizontalStep; 
const ringStep = maxDist / bucketCount;

const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x333333, transparent: true, opacity: 0.5 });
const wallPhysMaterial = new CANNON.Material('wall');

const ballWallContact = new CANNON.ContactMaterial(ballMaterial, wallPhysMaterial, {
  friction: 0.1,
  restitution: 0.2
});
world.addContactMaterial(ballWallContact);

for (let i = 1; i <= bucketCount; i++) {
  const size = i * ringStep * 2; // Width of the square
  
  // Visual Square Wall (Outline)
  const squareGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, 0.1, size));
  const squareMat = new THREE.LineBasicMaterial({ color: 0x444444, transparent: true, opacity: 0.3 });
  const squareLines = new THREE.LineSegments(squareGeo, squareMat);
  squareLines.position.y = floorY + 0.05;
  scene.add(squareLines);
}

// Multiplier Visualization (Square Heatmap)
const heatmapGeo = new THREE.PlaneGeometry(maxDist * 2, maxDist * 2, 64, 64);
const heatmapMat = new THREE.MeshBasicMaterial({ 
  vertexColors: true, 
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.3
});

const posAttribute = heatmapGeo.attributes.position;
const colors = [];
const centerColor = new THREE.Color(0x0000ff);
const edgeColor = new THREE.Color(0xff0000);

for (let i = 0; i < posAttribute.count; i++) {
  const x = posAttribute.getX(i);
  const y = posAttribute.getY(i); // Z in world space
  
  const dist = Math.max(Math.abs(x), Math.abs(y));
  const t = Math.min(dist / maxDist, 1);
  const color = centerColor.clone().lerp(edgeColor, t);
  colors.push(color.r, color.g, color.b);
}
heatmapGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

const heatmapMesh = new THREE.Mesh(heatmapGeo, heatmapMat);
heatmapMesh.rotation.x = -Math.PI / 2;
heatmapMesh.position.y = floorY + 0.02;
scene.add(heatmapMesh);


// --- Logic ---

// Approximation of the Error Function (erf)
function erf(x) {
  const sign = (x >= 0) ? 1 : -1;
  x = Math.abs(x);
  const a1 =  0.254829592;
  const a2 = -0.284496736;
  const a3 =  1.421413741;
  const a4 = -1.453152027;
  const a5 =  1.061405429;
  const p  =  0.3275911;

  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}

function getMultiplier(x, z) {
  const N = CONFIG.rows;
  const L = CONFIG.pegGap * 0.6;

    // Calculate distance from origin
    const distanceSquared = (x * x + z * z) / (L * L); // normalize by L

    // Statistical properties of 2D random walk after N steps
    // Each step: one of 8 directions, each with equal probability 1/8
    // Step vectors: (±1,0), (0,±1), (±1,±1) scaled by L

    // Variance per coordinate per step:
    // E[X^2] = (1/8) * L^2 * (0 + 1 + 1 + 1 + 0 + 1 + 1 + 1) = 6L^2/8 = 3L^2/4
    // After N steps: Var(X) = N * 3L^2/4
    // Similarly for Z: Var(Z) = N * 3L^2/4
    // E[X^2 + Z^2] = N * 3L^2/2

    const expectedDistanceSquared = N * 1.5; // in units of L^2

    // We want E[f(X,Z)] = 0.99
    // Using f(r^2) = a * exp(-λ * r^2)
    // For 2D random walk, if R^2 ~ distribution with E[R^2] = σ^2
    // Then E[exp(-λ*R^2)] can be approximated

    // For exponential decay centered at origin:
    // We want the base value at origin and decay such that expectation = 0.99
    const targetExpectation = 0.99;
    const baseValue = 1.05; // value at origin (x=0, z=0)

    // Decay rate: chosen so that E[baseValue * exp(-λ * R^2)] ≈ 0.99
    // For R^2 with mean μ = N*1.5, approximate λ ≈ (baseValue - target) / (baseValue * μ)
    const lambda = (baseValue - targetExpectation) / (baseValue * expectedDistanceSquared);

    // Exponential decay from center
    let value = baseValue * Math.exp(-lambda * distanceSquared);

    // Clamp to range [0.2, 1000]
    const minValue = 0.2;
    const maxValue = 1000;
    value = Math.max(minValue, Math.min(maxValue, value));

    return value;
}

function findClosestPeg(layerIndex, targetPos) {
  if (layerIndex >= pegLayers.length) return null;
  
  const pegs = pegLayers[layerIndex];
  let closest = null;
  let minDist = Infinity;
  
  for (const pegData of pegs) {
    const dist = pegData.pos.distanceToSquared(targetPos);
    if (dist < minDist) {
      minDist = dist;
      closest = pegData;
    }
  }
  return closest;
}

function spawnBall() {
  const bet = parseFloat(ui.betInput.value);
  if (isNaN(bet) || bet <= 0) return;
  if (balance < bet) {
    alert("Insufficient balance!");
    return;
  }
  
  balance -= bet;
  updateUI();
  
  // Create Ball Mesh
  const geometry = new THREE.SphereGeometry(CONFIG.ballRadius, 32, 32);
  const material = new THREE.MeshStandardMaterial({ 
    color: CONFIG.colors.ball,
    emissive: 0x440044,
    roughness: 0.1,
    metalness: 0.5
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  scene.add(mesh);
  
  // Create Ball Body (Kinematic for guided phase)
  const shape = new CANNON.Sphere(CONFIG.ballRadius);
  const body = new CANNON.Body({
    mass: 1,
    type: CANNON.Body.KINEMATIC, // Start guided
    material: ballMaterial,
    position: new CANNON.Vec3(0, CONFIG.startY + 2, 0)
  });
  body.addShape(shape);
  world.addBody(body);
  
  // Find first target (Center of Layer 0)
  // Layer 0 is 3x3, center is index 4? Or just find closest to 0,0
  const startTarget = findClosestPeg(0, new THREE.Vector3(0, CONFIG.startY, 0));
  
  balls.push({ 
    mesh, 
    body, 
    active: true, 
    bet, 
    settledTime: 0,
    mode: 'guided', // 'guided' or 'physics'
    currentLayer: -1,
    target: startTarget,
    speed: 10 // Descent speed
  });
}

function updateUI() {
  ui.balance.innerText = balance.toFixed(2);
}

function onBallLand(ballData, x, z) {
  const mult = getMultiplier(x, z);
  const win = ballData.bet * mult;
  
  balance += win;
  
  ui.lastWin.innerText = win.toFixed(2);
  ui.lastMult.innerText = mult.toFixed(2) + 'x';
  
  ui.lastMult.style.color = mult > 1 ? '#00ff00' : '#ff9800';
  if (mult > 10) ui.lastMult.style.color = '#ff00cc';
  
  updateHistory(mult);
  updateUI();
}

const timeouts = new Map(); // index -> timeoutId

function flashPeg(index) {
  const highlightColor = new THREE.Color(0xffffff); // Super bright white
  const baseColor = new THREE.Color(CONFIG.colors.peg);

  pegInstancedMesh.setColorAt(index, highlightColor);
  pegInstancedMesh.instanceColor.needsUpdate = true;

  if (timeouts.has(index)) {
    clearTimeout(timeouts.get(index));
  }

  const timeoutId = setTimeout(() => {
    pegInstancedMesh.setColorAt(index, baseColor);
    pegInstancedMesh.instanceColor.needsUpdate = true;
    timeouts.delete(index);
  }, 500); // 0.5 seconds

  timeouts.set(index, timeoutId);
}

// --- Loop ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  
  const dt = Math.min(clock.getDelta(), 0.1);
  
  // Update balls
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    
    if (b.mode === 'guided') {
      // Move towards target
      const currentPos = new THREE.Vector3(b.body.position.x, b.body.position.y, b.body.position.z);
      const targetData = b.target;
      if (!targetData) return; // Safety check

      const targetPos = targetData.pos;
      
      const dir = new THREE.Vector3().subVectors(targetPos, currentPos);
      const dist = dir.length();
      
      if (dist < 0.2) {
        // Reached target (Hit Peg)
        flashPeg(targetData.index);

        b.currentLayer++;
        
        if (b.currentLayer < CONFIG.rows - 1) {
          // Pick next target
          // 1/8 chance for direction
          const dirIndex = Math.floor(Math.random() * 8);
          const angle = dirIndex * (Math.PI / 4);
          
          // Calculate ideal next position
          // Move down by gap, and horizontally by gap/2 approx
          const horizontalOffset = CONFIG.pegGap * 0.6;
          const dx = Math.cos(angle) * horizontalOffset;
          const dz = Math.sin(angle) * horizontalOffset;
          
          const nextIdealPos = new THREE.Vector3(
            targetPos.x + dx,
            targetPos.y - CONFIG.pegGap,
            targetPos.z + dz
          );
          
          b.target = findClosestPeg(b.currentLayer + 1, nextIdealPos);
          
        } else {
          // Finished pyramid, switch to physics
          b.mode = 'physics';
          b.body.type = CANNON.Body.DYNAMIC;
          b.body.velocity.set(0, -5, 0); // Initial drop velocity
          
          // Add some random horizontal velocity to disperse slightly?
          // Or let it fall straight down from the last peg
          const spread = 2;
          b.body.velocity.x = (Math.random() - 0.5) * spread;
          b.body.velocity.z = (Math.random() - 0.5) * spread;
        }
      } else {
        // Move
        dir.normalize();
        const moveStep = dir.multiplyScalar(b.speed * dt);
        b.body.position.x += moveStep.x;
        b.body.position.y += moveStep.y;
        b.body.position.z += moveStep.z;
      }
    }
    
    // Sync mesh
    b.mesh.position.copy(b.body.position);
    b.mesh.quaternion.copy(b.body.quaternion);
    
    if (b.active && b.mode === 'physics') {
      // Check landing
      // Ball radius is 0.25. Floor is at floorY.
      // We want to trigger when the bottom of the ball touches the floor.
      // Center Y = floorY + radius.
      // Add a small tolerance (0.1) to ensure it definitely hit.
      if (b.body.position.y <= floorY + CONFIG.ballRadius + 0.1) {
        // Force stop immediately
        b.body.velocity.set(0, 0, 0);
        b.body.angularVelocity.set(0, 0, 0);
        b.body.type = CANNON.Body.STATIC; // Lock in place
        
        // Snap to floor visually
        b.body.position.y = floorY + CONFIG.ballRadius;
        b.mesh.position.y = floorY + CONFIG.ballRadius;
        
        onBallLand(b, b.body.position.x, b.body.position.z);
        b.active = false;
        
        setTimeout(() => {
           world.removeBody(b.body);
           scene.remove(b.mesh);
        }, 500);
      }
      
      if (b.body.position.y < floorY - 10) {
        b.active = false;
        world.removeBody(b.body);
        scene.remove(b.mesh);
      }
    }
  }
  
  world.step(1 / 60, dt, 3);
  controls.update();
  renderer.render(scene, camera);
}

// --- Event Listeners ---
ui.dropBtn.addEventListener('click', spawnBall);

ui.addBalanceBtn.addEventListener('click', () => {
  const amount = parseFloat(ui.addAmountInput.value);
  if (!isNaN(amount) && amount > 0) {
    balance += amount;
    updateUI();
  }
});

window.addEventListener('resize', () => {
  const width = gameContainer.clientWidth;
  const height = gameContainer.clientHeight;
  
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});

// Start
animate();
updateUI();
