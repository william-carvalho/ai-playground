const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

async function boot() {
  const THREE = await import(THREE_URL);

  const $ = (selector) => document.querySelector(selector);
  const canvas = $('#scene');
  const miniCanvas = $('#minimap');
  const mini = miniCanvas.getContext('2d');
  const ui = {
    loading: $('#loading'), intro: $('#intro'), help: $('#help'), fatal: $('#fatal'),
    speed: $('#speed'), altitude: $('#altitude'), boost: $('#boost-readout'), energy: $('#energy-bar'),
    missionTitle: $('#mission-title'), missionCount: $('#mission-count'), missionCopy: $('#mission-copy'),
    missionProgress: $('#mission-progress'), toast: $('#toast'), airLabel: $('#air-label'), soundBtn: $('#sound-btn')
  };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07131b);
  scene.fog = new THREE.FogExp2(0x07131b, 0.0072);

  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 900);
  camera.position.set(0, 5, 60);

  const hemi = new THREE.HemisphereLight(0x80d7e8, 0x10202a, 1.5);
  scene.add(hemi);
  scene.add(new THREE.AmbientLight(0xb8d6d8, 1.25));
  const sun = new THREE.DirectionalLight(0xffd9ad, 3.1);
  sun.position.set(-70, 110, 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -90; sun.shadow.camera.right = 90; sun.shadow.camera.top = 90; sun.shadow.camera.bottom = -90;
  scene.add(sun);

  const world = new THREE.Group();
  scene.add(world);

  const mats = {
    ground: new THREE.MeshStandardMaterial({ color: 0x1a2428, roughness: .92, metalness: .02 }),
    road: new THREE.MeshStandardMaterial({ color: 0x263034, roughness: .76, metalness: .08 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x273237, roughness: .78, metalness: .08 }),
    cyan: new THREE.MeshStandardMaterial({ color: 0x46d9c3, emissive: 0x123f38, emissiveIntensity: 2.2, roughness: .3, metalness: .65 }),
    amber: new THREE.MeshStandardMaterial({ color: 0xffa83d, emissive: 0x8a3d06, emissiveIntensity: 3, roughness: .35, metalness: .4 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x090d10, roughness: .28, metalness: .8 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x173842, roughness: .12, metalness: .15, transmission: .35, transparent: true, opacity: .86 }),
    white: new THREE.MeshStandardMaterial({ color: 0xd7e3df, emissive: 0x71817e, emissiveIntensity: .3, roughness: .68 }),
  };

  function box(w, h, d, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    return mesh;
  }

  // Arena base and shoreline
  const ground = box(390, .5, 390, mats.ground, 0, -.3, 0);
  ground.receiveShadow = true;
  world.add(ground);
  const grid = new THREE.GridHelper(390, 78, 0x31545a, 0x22353a);
  grid.position.y = .012;
  grid.material.transparent = true; grid.material.opacity = .42;
  world.add(grid);
  const water = box(95, .15, 410, new THREE.MeshStandardMaterial({ color: 0x092d39, emissive: 0x06212b, emissiveIntensity: .5, roughness: .25, metalness: .35 }), 220, -.22, 0);
  world.add(water);

  // Street grid
  const roadLines = [-120, -60, 0, 60, 120];
  roadLines.forEach((p) => {
    world.add(box(15, .035, 370, mats.road, p, .005, 0));
    world.add(box(370, .035, 15, mats.road, 0, .006, p));
    for (let s = -175; s <= 175; s += 12) {
      world.add(box(.15, .04, 4.4, mats.white, p, .031, s));
      world.add(box(4.4, .04, .15, mats.white, s, .032, p));
    }
  });

  // Procedural buildings; deterministic and asset-free.
  const palette = [0x243138, 0x1b252b, 0x303b3f, 0x202b31, 0x354046];
  function seeded(n) { const x = Math.sin(n * 129.31) * 43758.5453; return x - Math.floor(x); }
  let buildingIndex = 0;
  for (let gx = -150; gx <= 150; gx += 30) {
    for (let gz = -150; gz <= 150; gz += 30) {
      if (roadLines.some((r) => Math.abs(gx - r) < 16 || Math.abs(gz - r) < 16)) continue;
      const r1 = seeded(++buildingIndex), r2 = seeded(buildingIndex + 4), r3 = seeded(buildingIndex + 9);
      const w = 16 + r1 * 8, d = 15 + r2 * 9, h = 9 + r3 * 46;
      const mat = new THREE.MeshStandardMaterial({ color: palette[buildingIndex % palette.length], roughness: .72, metalness: .18 });
      const building = box(w, h, d, mat, gx + (r2 - .5) * 4, h / 2, gz + (r1 - .5) * 4);
      world.add(building);
      const crown = box(w * .82, .18, d * .82, buildingIndex % 4 === 0 ? mats.amber : mats.cyan, building.position.x, h + .1, building.position.z);
      crown.material = crown.material.clone(); crown.material.emissiveIntensity = .45;
      world.add(crown);
      for (let wy = 4; wy < h - 2; wy += 5) {
        if (seeded(buildingIndex + wy) > .28) {
          const windows = box(w + .03, .12, 1.1, seeded(buildingIndex * wy) > .58 ? mats.amber : mats.cyan, building.position.x, wy, building.position.z + d / 2 + .04);
          windows.material = windows.material.clone(); windows.material.emissiveIntensity = .65; windows.castShadow = false;
          world.add(windows);
        }
      }
    }
  }

  // Coast pylons and beacon tower
  for (let z = -175; z < 180; z += 25) {
    const pylon = box(.45, 3.5, .45, mats.dark, 173, 1.75, z);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.34, 10, 8), mats.cyan);
    lamp.position.set(173, 3.7, z); world.add(pylon, lamp);
  }
  const tower = new THREE.Group();
  tower.position.set(-116, 0, -118);
  tower.add(box(5, 54, 5, mats.dark, 0, 27, 0));
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5 + i * .4, .12, 8, 36), i % 2 ? mats.cyan : mats.amber);
    ring.rotation.x = Math.PI / 2; ring.position.y = 10 + i * 7; tower.add(ring);
  }
  world.add(tower);

  // The orbital launch ramp is an original tapered structure.
  const rampGeo = new THREE.BufferGeometry();
  const v = new Float32Array([
    -8,0,-70,  8,0,-70,  -7,11,-106,  7,11,-106,
    -8,-.2,-70, 8,-.2,-70, -7,0,-106, 7,0,-106
  ]);
  const idx = [0,1,2, 1,3,2, 0,2,4, 2,6,4, 1,5,3, 3,5,7, 2,3,6, 3,7,6, 4,5,0, 0,5,1];
  rampGeo.setAttribute('position', new THREE.BufferAttribute(v, 3)); rampGeo.setIndex(idx); rampGeo.computeVertexNormals();
  const ramp = new THREE.Mesh(rampGeo, mats.concrete); ramp.receiveShadow = true; ramp.castShadow = true; world.add(ramp);
  for (const x of [-7.2, 7.2]) {
    const rail = box(.2, .18, 38, mats.amber, x, 5.6, -88);
    rail.rotation.x = -.29; rail.castShadow = false; world.add(rail);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(14, .55, 10, 72, Math.PI * 1.55), mats.dark);
  arch.position.set(0, 13.5, -118); arch.rotation.z = -.86; world.add(arch);
  const archGlow = new THREE.Mesh(new THREE.TorusGeometry(14, .13, 8, 72, Math.PI * 1.55), mats.amber);
  archGlow.position.copy(arch.position); archGlow.rotation.copy(arch.rotation); world.add(archGlow);

  // Vehicle: Vector X1, a compact aerospace-inspired prototype.
  const car = new THREE.Group();
  scene.add(car);
  const lower = box(2.15, .34, 4.35, mats.dark, 0, .46, 0); car.add(lower);
  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -1.08,.42,2.05, 1.08,.42,2.05, -.94,.42,-2.05, .94,.42,-2.05,
    -.76,.95,1.18, .76,.95,1.18, -.82,.82,-1.5, .82,.82,-1.5
  ], 3));
  bodyGeo.setIndex([0,1,4,1,5,4, 1,3,5,3,7,5, 3,2,7,2,6,7, 2,0,6,0,4,6, 4,5,6,5,7,6, 0,2,1,1,2,3]);
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, mats.cyan); body.castShadow = true; car.add(body);
  const canopy = box(1.36, .38, 1.75, mats.glass, 0, 1.02, -.25); canopy.rotation.x = -.05; car.add(canopy);
  const nose = box(1.68, .09, .42, mats.amber, 0, .61, 1.91); car.add(nose);
  const tailLight = box(1.72, .08, .18, mats.amber, 0, .66, -2.09); car.add(tailLight);
  const wheels = [];
  for (const x of [-1.07, 1.07]) for (const z of [-1.28, 1.28]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .25, 16), mats.dark);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(x, .42, z); wheel.castShadow = true; wheels.push(wheel); car.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .27, 10), mats.amber); hub.rotation.z = Math.PI / 2; hub.position.copy(wheel.position); car.add(hub);
  }
  const thrusters = [];
  for (const x of [-.68, .68]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(.18, 1.5, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x63f6df, transparent: true, opacity: .75 }));
    cone.rotation.x = -Math.PI / 2; cone.position.set(x, .52, -2.72); cone.visible = false; thrusters.push(cone); car.add(cone);
  }
  const liftGlow = new THREE.Mesh(new THREE.CylinderGeometry(.72, .28, 1.5, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb24a, transparent: true, opacity: .33, side: THREE.DoubleSide }));
  liftGlow.position.y = -.38; liftGlow.visible = false; car.add(liftGlow);

  const checkpoints = [
    new THREE.Vector3(0, 3.4, 12),
    new THREE.Vector3(0, 3.4, -48),
    new THREE.Vector3(0, 15, -122),
    new THREE.Vector3(0, 7, -162)
  ];
  const rings = checkpoints.map((p, i) => {
    const g = new THREE.Group(); g.position.copy(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, .16, 10, 64), i === 3 ? mats.amber : mats.cyan);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(5.2, .55, 8, 64), new THREE.MeshBasicMaterial({ color: i === 3 ? 0xffa83d : 0x5cf4dc, transparent: true, opacity: .075 }));
    g.add(ring, halo); world.add(g); return g;
  });

  const state = {
    position: new THREE.Vector3(0, .48, 54), speed: 0, heading: Math.PI, vy: 0,
    pitch: 0, roll: 0, energy: 100, grounded: true, wasOnRamp: false,
    started: false, paused: true, checkpoint: 0, cameraMode: 0, sound: true, lastTime: performance.now()
  };
  const keys = Object.create(null);
  let toastTimer = 0;

  function showToast(message) {
    ui.toast.textContent = message; ui.toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 1700);
  }

  function reset(showMessage = true) {
    state.position.set(0, .48, 54); state.speed = 0; state.heading = Math.PI; state.vy = 0;
    state.pitch = 0; state.roll = 0; state.energy = 100; state.grounded = true; state.wasOnRamp = false;
    state.checkpoint = 0; rings.forEach((r) => r.visible = true); updateMission();
    if (showMessage) showToast('SISTEMA REINICIADO');
  }

  function updateMission() {
    const done = state.checkpoint;
    ui.missionCount.textContent = `${Math.min(done, 4)} / 4`;
    ui.missionProgress.style.width = `${Math.min(done, 4) * 25}%`;
    if (done < 2) {
      ui.missionTitle.textContent = 'Portal costeiro';
      ui.missionCopy.textContent = 'Atravesse os anéis luminosos e alcance a rampa orbital.';
    } else if (done < 4) {
      ui.missionTitle.textContent = 'Sequência orbital';
      ui.missionCopy.textContent = 'Use boost na rampa e estabilize o protótipo no ar.';
    } else {
      ui.missionTitle.textContent = 'Percurso concluído';
      ui.missionCopy.textContent = 'Voo certificado. Continue explorando a cidade livremente.';
    }
  }

  // Tiny synthesized drivetrain — no copied or third-party audio assets.
  let audio = null;
  function initAudio() {
    if (audio) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const master = ctx.createGain(); master.gain.value = .10; master.connect(ctx.destination);
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 260;
    const gain = ctx.createGain(); gain.gain.value = 0;
    osc.connect(filter); filter.connect(gain); gain.connect(master); osc.start();
    audio = { ctx, master, osc, filter, gain };
  }
  function updateAudio(boosting, lifting) {
    if (!audio) return;
    const t = audio.ctx.currentTime;
    const active = state.started && !state.paused && state.sound;
    audio.gain.gain.setTargetAtTime(active ? .18 + Math.min(Math.abs(state.speed) / 120, .18) : 0, t, .08);
    audio.osc.frequency.setTargetAtTime(45 + Math.abs(state.speed) * 2.8 + (boosting ? 38 : 0) + (lifting ? 20 : 0), t, .06);
    audio.filter.frequency.setTargetAtTime(220 + Math.abs(state.speed) * 17 + (boosting ? 620 : 0), t, .05);
  }

  function groundAt(x, z) {
    if (Math.abs(x) < 8 && z <= -70 && z >= -106) {
      const t = (-70 - z) / 36;
      return .48 + 11 * t * t;
    }
    return .48;
  }

  function physics(dt) {
    if (!state.started || state.paused) return;
    const forward = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
    const steer = (keys.a ? 1 : 0) - (keys.d ? 1 : 0);
    const boosting = !!keys.shift && state.energy > .5;
    const lifting = !!keys.space && state.energy > .5;

    if (forward > 0) state.speed += (state.speed < 24 ? 17 : 9) * dt;
    if (forward < 0) state.speed -= (state.speed > 0 ? 29 : 9) * dt;
    if (!forward) state.speed *= Math.pow(.987, dt * 60);
    if (boosting) { state.speed += 24 * dt; state.energy -= 25 * dt; }
    if (lifting) { state.vy += 18 * dt; state.energy -= 31 * dt; state.grounded = false; }
    if (!boosting && !lifting) state.energy += (state.grounded ? 15 : 7) * dt;
    state.energy = THREE.MathUtils.clamp(state.energy, 0, 100);
    state.speed = THREE.MathUtils.clamp(state.speed, -11, boosting ? 53 : 42);

    const air = !state.grounded;
    const steerRate = air ? 1.08 : (.35 + Math.min(Math.abs(state.speed) / 13, 1.25));
    if (steer) state.heading += steer * steerRate * dt * (air ? 1 : Math.sign(state.speed || 1));
    state.roll = THREE.MathUtils.lerp(state.roll, air ? steer * .55 : -steer * Math.min(Math.abs(state.speed) / 45, .18), dt * 4);

    const dx = Math.sin(state.heading) * state.speed * dt;
    const dz = Math.cos(state.heading) * state.speed * dt;
    state.position.x += dx; state.position.z += dz;

    const onRamp = Math.abs(state.position.x) < 8 && state.position.z <= -70 && state.position.z >= -106;
    const floor = groundAt(state.position.x, state.position.z);
    if (onRamp && !lifting) {
      const t = (-70 - state.position.z) / 36;
      state.position.y = floor; state.vy = Math.max(0, state.speed * .03); state.grounded = true;
      state.pitch = THREE.MathUtils.lerp(state.pitch, -.56 * t, dt * 6); state.wasOnRamp = true;
    } else {
      if (state.wasOnRamp && state.position.z < -106) {
        state.vy = Math.max(state.vy, Math.max(8.5, state.speed * .24));
        state.grounded = false; state.wasOnRamp = false; showToast('LANÇAMENTO VETORIAL');
      }
      if (!state.grounded || state.position.y > floor) {
        state.vy -= 9.81 * dt; state.position.y += state.vy * dt;
        state.pitch = THREE.MathUtils.lerp(state.pitch, THREE.MathUtils.clamp(-state.vy * .018, -.24, .22), dt * 2.6);
      }
      if (state.position.y <= floor) {
        if (!state.grounded && state.vy < -7) showToast('POUSO FORTE — SISTEMA ESTÁVEL');
        state.position.y = floor; state.vy = 0; state.grounded = true;
        state.pitch = THREE.MathUtils.lerp(state.pitch, 0, dt * 7);
      }
    }

    if (Math.abs(state.position.x) > 187 || Math.abs(state.position.z) > 187) {
      state.position.x = THREE.MathUtils.clamp(state.position.x, -187, 187);
      state.position.z = THREE.MathUtils.clamp(state.position.z, -187, 187);
      state.speed *= -.28; showToast('LIMITE DA ARENA');
    }

    const target = checkpoints[state.checkpoint];
    if (target && state.position.distanceTo(target) < 7.4) {
      rings[state.checkpoint].visible = false; state.checkpoint += 1; updateMission();
      showToast(state.checkpoint === 4 ? 'PERCURSO CONCLUÍDO — 04/04' : `PORTAL SINCRONIZADO — 0${state.checkpoint}/04`);
    }

    thrusters.forEach((t, i) => { t.visible = boosting; t.scale.y = .75 + Math.sin(performance.now() * .018 + i) * .18; });
    liftGlow.visible = lifting; liftGlow.scale.y = .7 + Math.sin(performance.now() * .021) * .12;
    ui.airLabel.classList.toggle('show', !state.grounded);
    updateAudio(boosting, lifting);
  }

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  function updateCamera(dt) {
    const f = new THREE.Vector3(Math.sin(state.heading), 0, Math.cos(state.heading));
    const right = new THREE.Vector3(f.z, 0, -f.x);
    if (state.cameraMode === 0) {
      camPos.copy(state.position).addScaledVector(f, -8.4).addScaledVector(up, 4.1 + Math.min(Math.abs(state.speed) / 45, 1.4));
      camLook.copy(state.position).addScaledVector(f, 5).addScaledVector(up, 1.2);
    } else if (state.cameraMode === 1) {
      camPos.copy(state.position).addScaledVector(f, 1.18).addScaledVector(up, 1.25);
      camLook.copy(state.position).addScaledVector(f, 18).addScaledVector(up, .75);
    } else {
      camPos.copy(state.position).addScaledVector(f, -13).addScaledVector(right, 9).addScaledVector(up, 7.5);
      camLook.copy(state.position).addScaledVector(f, 2).addScaledVector(up, 1.1);
    }
    const follow = 1 - Math.pow(.002, dt);
    camera.position.lerp(camPos, follow);
    camera.lookAt(camLook);
    camera.fov = THREE.MathUtils.lerp(camera.fov, 58 + Math.min(Math.abs(state.speed), 45) * .19, dt * 3);
    camera.updateProjectionMatrix();
  }

  function updateCar(dt, time) {
    car.position.copy(state.position); car.rotation.set(state.pitch, state.heading, state.roll, 'YXZ');
    wheels.forEach((wheel) => wheel.rotation.x -= state.speed * dt * 2.35);
    rings.forEach((ring, i) => {
      ring.rotation.z = Math.sin(time * .0007 + i) * .08;
      ring.children[1].material.opacity = .055 + Math.sin(time * .003 + i) * .025;
    });
  }

  function updateUI() {
    ui.speed.textContent = String(Math.round(Math.abs(state.speed) * 3.6)).padStart(3, '0');
    ui.altitude.textContent = `${Math.max(0, state.position.y - .48).toFixed(1)} m`;
    ui.energy.style.width = `${state.energy}%`;
    ui.energy.style.background = state.energy < 20 ? 'var(--danger)' : 'var(--cyan)';
    ui.boost.textContent = state.energy < 8 ? 'RECARGA' : keys.shift ? 'ATIVO' : 'PRONTO';
  }

  function drawMinimap() {
    const w = miniCanvas.width, h = miniCanvas.height, scale = .39;
    mini.clearRect(0, 0, w, h);
    mini.save(); mini.translate(w / 2, h / 2);
    mini.strokeStyle = 'rgba(255,255,255,.12)'; mini.lineWidth = 5.2;
    roadLines.forEach((p) => {
      mini.beginPath(); mini.moveTo((p - state.position.x) * scale, -76); mini.lineTo((p - state.position.x) * scale, 76); mini.stroke();
      mini.beginPath(); mini.moveTo(-76, (p - state.position.z) * scale); mini.lineTo(76, (p - state.position.z) * scale); mini.stroke();
    });
    checkpoints.forEach((p, i) => {
      if (i < state.checkpoint) return;
      mini.beginPath(); mini.fillStyle = i === state.checkpoint ? '#ffb24a' : 'rgba(255,178,74,.35)';
      mini.arc((p.x - state.position.x) * scale, (p.z - state.position.z) * scale, i === state.checkpoint ? 4 : 2.5, 0, Math.PI * 2); mini.fill();
    });
    mini.rotate(-state.heading); mini.fillStyle = '#65f5dc'; mini.shadowColor = '#65f5dc'; mini.shadowBlur = 8;
    mini.beginPath(); mini.moveTo(0, -8); mini.lineTo(5, 6); mini.lineTo(0, 3); mini.lineTo(-5, 6); mini.closePath(); mini.fill();
    mini.restore();
  }

  function animate(time) {
    const dt = Math.min((time - state.lastTime) / 1000, .033); state.lastTime = time;
    physics(dt); updateCar(dt, time); updateCamera(dt); updateUI(); drawMinimap();
    renderer.render(scene, camera); requestAnimationFrame(animate);
  }

  function setKey(name, value) { keys[name] = value; }
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['w','a','s','d','shift',' '].includes(k)) e.preventDefault();
    if (k === ' ') setKey('space', true); else setKey(k, true);
    if (k === 'r') reset();
    if (k === 'c') cycleCamera();
    if (k === 'escape' && state.started) toggleHelp();
  }, { passive: false });
  addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); setKey(k === ' ' ? 'space' : k, false); });
  addEventListener('blur', () => Object.keys(keys).forEach((k) => keys[k] = false));

  document.querySelectorAll('[data-key]').forEach((button) => {
    const key = button.dataset.key;
    const on = (e) => { e.preventDefault(); setKey(key, true); };
    const off = (e) => { e.preventDefault(); setKey(key, false); };
    button.addEventListener('pointerdown', on); button.addEventListener('pointerup', off); button.addEventListener('pointercancel', off); button.addEventListener('pointerleave', off);
  });

  function cycleCamera() { state.cameraMode = (state.cameraMode + 1) % 3; showToast(['CÂMERA PERSEGUIÇÃO','CÂMERA COCKPIT','CÂMERA CINEMÁTICA'][state.cameraMode]); }
  function toggleHelp(forceOpen) {
    const opening = forceOpen ?? ui.help.classList.contains('hidden');
    ui.help.classList.toggle('hidden', !opening); state.paused = opening;
  }
  $('#camera-btn').addEventListener('click', cycleCamera);
  $('#help-btn').addEventListener('click', () => toggleHelp(true));
  $('#help-close').addEventListener('click', () => toggleHelp(false));
  $('#resume-btn').addEventListener('click', () => toggleHelp(false));
  $('#sound-btn').addEventListener('click', () => {
    initAudio(); state.sound = !state.sound; ui.soundBtn.classList.toggle('muted', !state.sound); showToast(state.sound ? 'ÁUDIO ATIVO' : 'ÁUDIO SILENCIADO');
  });
  $('#start-btn').addEventListener('click', () => {
    initAudio(); if (audio?.ctx.state === 'suspended') audio.ctx.resume();
    ui.intro.classList.add('hidden'); state.started = true; state.paused = false; showToast('VECTOR X1 CONECTADO');
  });
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight, false); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state.started) state.paused = true; });

  updateMission(); updateCar(0, 0); updateCamera(.1); renderer.render(scene, camera);
  requestAnimationFrame(animate);
  setTimeout(() => ui.loading.classList.add('done'), 550);
}

boot().catch((error) => {
  console.error(error);
  document.querySelector('#loading')?.classList.add('done');
  document.querySelector('#fatal')?.classList.remove('hidden');
});
