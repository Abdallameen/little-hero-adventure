/* =========================================================
   3D Worlds Engine (Three.js)
   - Theme 'crystal': Level 4 (عالم الكريستال 3D)
   - Theme 'carnival': Level 9 (مدينة الألعاب الليلية 3D)
   Supports Magic Wand weapon & Baba/Mama Assist Shockwave/Slow!
   ========================================================= */

window.Level3D = (function () {
  let container = null;
  let renderer, scene, camera;
  let active = false;
  let animId = null;
  let lastTime = 0;

  let playerGroup, playerMesh, wandMesh, wandTip, shieldBubble;
  let companionGroup, companionMesh;
  let frameTextures = { idle: null, run1: null, run2: null, jump: null };
  let walkCycle3D = 0;
  let playerPos = { x: 0, y: 1.5, z: 0 };
  let playerVel = { x: 0, y: 0, z: 0 };
  let onGround = false;
  let jumpsLeft = 2;
  let invulnTimer = 0;
  let shootCooldown = 0;
  let facingYaw = 0;

  let platforms = [];
  let stars = [];
  let enemies = [];
  let projectiles = [];
  let particles = [];
  let spinningProps = [];
  let goalZ = -110;
  let callbacks = {};
  let currentTheme = 'crystal';

  function createPlatform(x, y, z, w, h, d, color = 0xa855f7, moveX = 0, isBridge = false) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: isBridge ? 0.2 : 0.35,
      metalness: isBridge ? 0.4 : 0.15,
      emissive: isBridge ? color : 0x000000,
      emissiveIntensity: isBridge ? 0.25 : 0
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y - h / 2, z);
    mesh.receiveShadow = true;

    const topGeo = new THREE.BoxGeometry(w + 0.12, 0.2, d + 0.12);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: color,
      emissiveIntensity: currentTheme === 'carnival' ? 0.75 : 0.35
    });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.y = h / 2;
    mesh.add(topMesh);

    // Neon edge rails for Carnival bridges
    if (isBridge && currentTheme === 'carnival') {
      [-w / 2 + 0.2, w / 2 - 0.2].forEach((lx) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.45, d),
          new THREE.MeshBasicMaterial({ color: 0xffd166 })
        );
        rail.position.set(lx, h / 2 + 0.2, 0);
        mesh.add(rail);
      });
    }

    scene.add(mesh);
    platforms.push({ mesh, x, y, z, w, h, d, baseX: x, moveX });
  }

  function createStar(x, y, z) {
    const geo = new THREE.OctahedronGeometry(0.65, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.7,
      metalness: 0.4,
      roughness: 0.2
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    stars.push({ mesh, x, y, z, collected: false, phase: Math.random() * 6 });
  }

  function createEnemy(x, y, z, rangeX = 3, color = 0xff4d6d) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 16, 16),
      new THREE.MeshStandardMaterial({ color, roughness: 0.3 })
    );
    body.scale.set(1.1, 0.85, 1.1);
    group.add(body);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    [-0.3, 0.3].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), eyeMat);
      eye.position.set(ex, 0.15, 0.72);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), pupilMat);
      pupil.position.set(0, 0, 0.14);
      eye.add(pupil);
      group.add(eye);
    });

    group.position.set(x, y + 0.75, z);
    scene.add(group);
    enemies.push({
      mesh: group,
      baseX: x,
      x,
      y: y + 0.75,
      z,
      rangeX,
      speed: 2.2 + Math.random() * 1.2,
      phase: Math.random() * 6,
      alive: true,
      color
    });
  }

  function createFerrisWheel(x, y, z) {
    const group = new THREE.Group();
    // Base stand
    const standMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 });
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 18, 0.6), standMat);
    leg1.position.set(-1.5, 8, 0);
    leg1.rotation.z = -0.15;
    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 18, 0.6), standMat);
    leg2.position.set(1.5, 8, 0);
    leg2.rotation.z = 0.15;
    group.add(leg1, leg2);

    // Rotating wheel
    const wheel = new THREE.Group();
    wheel.position.set(0, 15, 0);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(9, 0.35, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xf472b6 })
    );
    wheel.add(ring);

    const gondolaColors = [0x38bdf8, 0xffd166, 0x10b981, 0xfb7185, 0xa855f7, 0xff9f1c];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 18, 0.15),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      spoke.rotation.z = a;
      if (i < 6) wheel.add(spoke);

      const pod = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 1.4, 1.4),
        new THREE.MeshStandardMaterial({
          color: gondolaColors[i % gondolaColors.length],
          emissive: gondolaColors[i % gondolaColors.length],
          emissiveIntensity: 0.6
        })
      );
      pod.position.set(Math.cos(a) * 9, Math.sin(a) * 9, 0);
      wheel.add(pod);
    }
    group.add(wheel);
    group.position.set(x, y, z);
    scene.add(group);
    spinningProps.push({ mesh: wheel, axis: 'z', speed: 0.45 });
  }

  function createCarousel(x, y, z) {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(4.5, 4.8, 0.8, 16),
      new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0x9d174d, emissiveIntensity: 0.4 })
    );
    group.add(base);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 6, 8),
      new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xd97706, emissiveIntensity: 0.5 })
    );
    pole.position.y = 3;
    group.add(pole);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(5, 3, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5 })
    );
    roof.position.y = 7.2;
    group.add(roof);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 10, 10),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffd166 : 0xf472b6 })
      );
      orb.position.set(Math.cos(a) * 3.2, 2.2, Math.sin(a) * 3.2);
      group.add(orb);
    }
    group.position.set(x, y, z);
    scene.add(group);
    spinningProps.push({ mesh: group, axis: 'y', speed: 1.1 });
  }

  function createGoalCastle(z) {
    const group = new THREE.Group();
    const isCarnival = currentTheme === 'carnival';
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(7.5, 6, 5),
      new THREE.MeshStandardMaterial({
        color: isCarnival ? 0x38bdf8 : 0xf472b6,
        emissive: isCarnival ? 0x0369a1 : 0x000000,
        emissiveIntensity: isCarnival ? 0.35 : 0,
        roughness: 0.3
      })
    );
    base.position.y = 3;
    group.add(base);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(5.8, 4.8, 4),
      new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xf59e0b, emissiveIntensity: 0.4 })
    );
    roof.position.y = 8.4;
    roof.rotation.y = Math.PI / 4;
    group.add(roof);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 3.6, 0.4),
      new THREE.MeshBasicMaterial({ color: isCarnival ? 0xfef08a : 0x38bdf8 })
    );
    door.position.set(0, 1.8, 2.5);
    group.add(door);

    group.position.set(0, 0, z);
    scene.add(group);
  }

  function spawnParticles3D(x, y, z, colorHex, count = 12) {
    const geo = new THREE.SphereGeometry(0.18, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      scene.add(m);
      particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 9,
        vy: Math.random() * 6 + 2,
        vz: (Math.random() - 0.5) * 9,
        life: 0.7 + Math.random() * 0.4
      });
    }
  }

  function buildFrameTextures(heroFrames) {
    const makeTex = (c) => {
      if (!c) return null;
      const t = new THREE.CanvasTexture(c);
      t.needsUpdate = true;
      return t;
    };
    frameTextures.idle = makeTex(heroFrames.idle);
    frameTextures.run1 = makeTex(heroFrames.run1) || frameTextures.idle;
    frameTextures.run2 = makeTex(heroFrames.run2) || frameTextures.idle;
    frameTextures.jump = makeTex(heroFrames.jump) || frameTextures.idle;
  }

  function buildPlayer(heroFrames, aishaCanvas) {
    playerGroup = new THREE.Group();
    buildFrameTextures(heroFrames);

    const baseCanvas = heroFrames.idle;
    const aspect = baseCanvas.width / baseCanvas.height;
    const h = 2.6;
    const w = h * aspect;

    const mat = new THREE.MeshBasicMaterial({
      map: frameTextures.idle,
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide
    });
    playerMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    playerMesh.position.y = h / 2;
    playerGroup.add(playerMesh);

    // 3D Magic Star Wand
    wandMesh = new THREE.Group();
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.6, roughness: 0.2 })
    );
    stick.rotation.x = Math.PI / 4;
    wandMesh.add(stick);

    wandTip = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: 0xff6b9d,
        emissive: 0xff4d6d,
        emissiveIntensity: 0.9
      })
    );
    wandTip.position.set(0, 0.45, -0.45);
    wandMesh.add(wandTip);
    wandMesh.position.set(0.85, 1.35, -0.35);
    playerGroup.add(wandMesh);

    // Mama's shield bubble visual
    shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.28, wireframe: false })
    );
    shieldBubble.position.y = 1.3;
    shieldBubble.visible = false;
    playerGroup.add(shieldBubble);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.7, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.05;
    playerGroup.add(shadow);

    scene.add(playerGroup);

    // In Carnival 3D (Level 9), Aisha follows right behind Sara!
    companionGroup = null;
    companionMesh = null;
    if (currentTheme === 'carnival' && aishaCanvas) {
      companionGroup = new THREE.Group();
      const atex = new THREE.CanvasTexture(aishaCanvas);
      atex.needsUpdate = true;
      const aa = aishaCanvas.width / aishaCanvas.height;
      const ah = 2.0;
      const aw = ah * aa;
      companionMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(aw, ah),
        new THREE.MeshBasicMaterial({ map: atex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide })
      );
      companionMesh.position.y = ah / 2;
      companionGroup.add(companionMesh);
      companionGroup.position.set(-1.5, 1.5, 5);
      scene.add(companionGroup);
    }
  }

  function updateFrames(heroFrames) {
    if (!playerMesh || !heroFrames) return;
    buildFrameTextures(heroFrames);
    playerMesh.material.map = frameTextures.idle;
    playerMesh.material.needsUpdate = true;
  }

  function triggerBabaShockwave() {
    if (!active || !scene) return;
    let defeated = 0;
    for (const e of enemies) {
      if (!e.alive) continue;
      e.alive = false;
      e.mesh.visible = false;
      spawnParticles3D(e.x, e.y, e.z, 0x38bdf8, 18);
      defeated++;
    }
    spawnParticles3D(playerPos.x, playerPos.y + 1.5, playerPos.z - 4, 0xffd166, 26);
    if (defeated > 0 && callbacks.onEnemyDefeat) {
      for (let i = 0; i < defeated; i++) callbacks.onEnemyDefeat();
    }
  }

  function shootMagic() {
    if (!active || shootCooldown > 0) return;
    shootCooldown = 0.28;
    if (callbacks.onShoot) callbacks.onShoot();

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.4, 0),
      new THREE.MeshBasicMaterial({ color: currentTheme === 'carnival' ? 0xf472b6 : 0x38bdf8 })
    );
    const startX = playerPos.x + 0.6;
    const startY = playerPos.y + 1.4;
    const startZ = playerPos.z - 0.8;
    orb.position.set(startX, startY, startZ);
    scene.add(orb);

    projectiles.push({
      mesh: orb,
      vx: Math.sin(facingYaw) * -28,
      vz: Math.cos(facingYaw) * -28,
      life: 1.6
    });

    spawnParticles3D(startX, startY, startZ, 0xffd166, 6);
  }

  function start(containerEl, heroFrames, cbs, theme = 'crystal', aishaCanvas = null) {
    stop();
    container = containerEl;
    callbacks = cbs || {};
    currentTheme = theme;
    container.innerHTML = '';

    scene = new THREE.Scene();
    const bgHex = theme === 'carnival' ? 0x0f172a : 0x1e1b4b;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, theme === 'carnival' ? 0.011 : 0.014);

    camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 240);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, theme === 'carnival' ? 0.65 : 0.75));
    const dirLight = new THREE.DirectionalLight(theme === 'carnival' ? 0xfbcfe8 : 0xfff5d6, 0.95);
    dirLight.position.set(15, 30, 20);
    scene.add(dirLight);

    // Stars in night sky
    const starGeo = new THREE.BufferGeometry();
    const starVerts = [];
    for (let i = 0; i < 360; i++) {
      starVerts.push((Math.random() - 0.5) * 180, Math.random() * 65 + 5, -Math.random() * 190 + 20);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.55 })));

    platforms = [];
    stars = [];
    enemies = [];
    projectiles = [];
    particles = [];
    spinningProps = [];

    if (theme === 'carnival') {
      // Level 9: Night Carnival 3D!
      createPlatform(0, 0, 0, 11, 1.5, 16, 0xec4899, 0, true);
      createPlatform(0, 0.4, -18, 6.5, 1.2, 16, 0x38bdf8, 0, true);
      createPlatform(0, 1.0, -37, 8, 1.5, 14, 0xf59e0b, 4.0, true);
      createPlatform(0, 1.6, -56, 10, 1.5, 16, 0xa855f7, 0, true);
      createPlatform(0, 2.0, -76, 6.5, 1.2, 16, 0x10b981, -4.0, true);
      createPlatform(0, 2.2, -96, 10, 1.5, 16, 0xf472b6, 0, true);
      createPlatform(0, 0, -118, 13, 1.5, 18, 0xffd166, 0, true);
      goalZ = -122;
      createGoalCastle(goalZ);

      // Ferris Wheels & Carousels along the sides
      createFerrisWheel(-18, -2, -36);
      createFerrisWheel(19, -2, -80);
      createCarousel(15, 0, -18);
      createCarousel(-16, 0, -58);
      createCarousel(15, 0, -102);

      [-8, -16, -24, -36, -48, -56, -68, -76, -88, -96, -106, -114].forEach((z, i) => {
        createStar((i % 3 - 1) * 2.2, 3.2 + (i % 2) * 0.7, z);
      });

      createEnemy(0, 0.4, -18, 2.5, 0xf472b6);
      createEnemy(0, 1.6, -54, 3.8, 0x38bdf8);
      createEnemy(0, 1.6, -60, 3.8, 0xa855f7);
      createEnemy(0, 2.2, -94, 3.8, 0xf59e0b);
      createEnemy(0, 2.2, -100, 3.8, 0xef4444);
    } else {
      // Level 4: Crystal World 3D
      createPlatform(0, 0, 0, 10, 1.5, 16, 0x8b5cf6);
      createPlatform(0, 0.5, -18, 8, 1.5, 14, 0xec4899);
      createPlatform(0, 1.2, -35, 7, 1.5, 12, 0x38bdf8, 3.5);
      createPlatform(0, 1.8, -52, 9, 1.5, 16, 0xa855f7);
      createPlatform(0, 2.2, -70, 7, 1.5, 12, 0x10b981, -3.5);
      createPlatform(0, 2.5, -88, 9, 1.5, 16, 0xf472b6);
      createPlatform(0, 0, -108, 12, 1.5, 16, 0xffd166);
      goalZ = -112;
      createGoalCastle(goalZ);

      [-6, -14, -20, -32, -38, -48, -54, -68, -74, -84, -92, -102].forEach((z, i) => {
        createStar((i % 3 - 1) * 2.2, 3.2 + (i % 2) * 0.8, z);
      });

      createEnemy(0, 0.5, -18, 3, 0xff4d6d);
      createEnemy(0, 1.8, -50, 3.5, 0xa855f7);
      createEnemy(0, 1.8, -56, 3.5, 0xef4444);
      createEnemy(0, 2.5, -86, 3.5, 0xec4899);
      createEnemy(0, 2.5, -92, 3.5, 0x8b5cf6);
    }

    buildPlayer(heroFrames, aishaCanvas);
    playerPos = { x: 0, y: 1.5, z: 3 };
    playerVel = { x: 0, y: 0, z: 0 };
    onGround = false;
    jumpsLeft = 2;
    invulnTimer = 0;
    shootCooldown = 0;
    facingYaw = 0;

    active = true;
    lastTime = performance.now();
    window.addEventListener('resize', onResize);
    loop(lastTime);
  }

  function onResize() {
    if (!active || !container || !renderer || !camera) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  }

  function stop() {
    active = false;
    if (animId) cancelAnimationFrame(animId);
    window.removeEventListener('resize', onResize);
    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
  }

  function loop(now) {
    if (!active) return;
    animId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    const input = callbacks.getInput ? callbacks.getInput() : {};
    const slowMult = input.enemiesSlowed ? 0.45 : 1.0;
    const speedBonus = input.speedBoost ? 1.4 : 1.0;
    if (shieldBubble) shieldBubble.visible = Boolean(input.shieldActive);

    if (shootCooldown > 0) shootCooldown -= dt;
    if (invulnTimer > 0) invulnTimer -= dt;

    const t = now * 0.001;
    // Rotate carnival rides
    for (const sp of spinningProps) {
      sp.mesh.rotation[sp.axis] += sp.speed * dt;
    }

    for (const p of platforms) {
      if (p.moveX) {
        const newX = p.baseX + Math.sin(t * 1.25) * p.moveX;
        const dx = newX - p.x;
        p.x = newX;
        p.mesh.position.x = newX;
        if (onGround && Math.abs(playerPos.z - p.z) < p.d / 2 && Math.abs(playerPos.y - p.y) < 0.4) {
          playerPos.x += dx;
        }
      }
    }

    const speed = 11.5 * speedBonus;
    let mx = 0, mz = 0;
    if (input.left) mx -= 1;
    if (input.right) mx += 1;
    if (input.up) mz -= 1;
    if (input.down) mz += 1;

    playerVel.x = mx * speed;
    playerVel.z = mz * speed;

    if (input.jumpPressed) {
      if (onGround) {
        playerVel.y = 12.8;
        onGround = false;
        jumpsLeft = 1;
        if (callbacks.onJump) callbacks.onJump(false);
      } else if (jumpsLeft > 0) {
        playerVel.y = 11.8;
        jumpsLeft--;
        if (callbacks.onJump) callbacks.onJump(true);
        spawnParticles3D(playerPos.x, playerPos.y, playerPos.z, 0xffd166, 8);
      }
    }

    if (input.attackPressed) {
      shootMagic();
    }

    playerVel.y -= 28 * dt;
    const prevY = playerPos.y;
    playerPos.x += playerVel.x * dt;
    playerPos.y += playerVel.y * dt;
    playerPos.z += playerVel.z * dt;

    onGround = false;
    for (const p of platforms) {
      if (
        Math.abs(playerPos.x - p.x) < p.w / 2 + 0.45 &&
        Math.abs(playerPos.z - p.z) < p.d / 2 + 0.45 &&
        playerVel.y <= 0 &&
        prevY >= p.y - 0.35 &&
        playerPos.y <= p.y + 0.12
      ) {
        playerPos.y = p.y;
        playerVel.y = 0;
        onGround = true;
        jumpsLeft = 2;
      }
    }

    if (playerPos.y < -12) {
      if (callbacks.onHurt) callbacks.onHurt();
      playerPos.x = 0;
      playerPos.y = 4;
      playerPos.z = Math.min(3, playerPos.z + 10);
      playerVel.y = 0;
    }

    const isMoving3D = Math.abs(playerVel.x) > 0.5 || Math.abs(playerVel.z) > 0.5;
    if (isMoving3D && onGround) walkCycle3D += dt * 10;
    let targetTex = frameTextures.idle;
    if (!onGround) {
      targetTex = frameTextures.jump;
    } else if (isMoving3D) {
      const step = Math.floor(walkCycle3D) % 4;
      targetTex = step === 0 ? frameTextures.run1 : step === 2 ? frameTextures.run2 : frameTextures.idle;
    }
    if (playerMesh.material.map !== targetTex && targetTex) {
      playerMesh.material.map = targetTex;
      playerMesh.material.needsUpdate = true;
    }
    if (playerVel.x < -0.5) playerMesh.scale.x = -1;
    else if (playerVel.x > 0.5) playerMesh.scale.x = 1;

    const runBob = isMoving3D && onGround ? Math.abs(Math.sin(walkCycle3D * 1.5)) * 0.18 : 0;
    playerGroup.position.set(playerPos.x, playerPos.y + runBob, playerPos.z);
    playerGroup.visible = invulnTimer <= 0 || Math.floor(t * 14) % 2 === 0;
    wandTip.rotation.y += dt * 4;

    if (companionGroup) {
      companionGroup.position.x += (playerPos.x - 1.3 - companionGroup.position.x) * 0.12;
      companionGroup.position.y += (playerPos.y + runBob * 0.8 - companionGroup.position.y) * 0.12;
      companionGroup.position.z += (playerPos.z + 2.0 - companionGroup.position.z) * 0.12;
    }

    for (const s of stars) {
      if (s.collected) continue;
      s.mesh.rotation.y += dt * 2.5;
      s.mesh.position.y = s.y + Math.sin(t * 3 + s.phase) * 0.3;
      const dist = Math.hypot(playerPos.x - s.x, playerPos.y + 1.2 - s.y, playerPos.z - s.z);
      if (dist < 1.8) {
        s.collected = true;
        s.mesh.visible = false;
        spawnParticles3D(s.x, s.y, s.z, 0xffd166, 10);
        if (callbacks.onStar) callbacks.onStar(1);
      }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.mesh.position.x += pr.vx * dt;
      pr.mesh.position.z += pr.vz * dt;
      pr.mesh.rotation.x += dt * 8;
      pr.mesh.rotation.y += dt * 8;
      pr.life -= dt;

      let hit = false;
      for (const e of enemies) {
        if (!e.alive) continue;
        const d = pr.mesh.position.distanceTo(e.mesh.position);
        if (d < 1.6) {
          e.alive = false;
          e.mesh.visible = false;
          hit = true;
          spawnParticles3D(e.x, e.y, e.z, e.color, 16);
          if (callbacks.onEnemyDefeat) callbacks.onEnemyDefeat();
          break;
        }
      }

      if (hit || pr.life <= 0) {
        scene.remove(pr.mesh);
        projectiles.splice(i, 1);
      }
    }

    for (const e of enemies) {
      if (!e.alive) continue;
      e.x = e.baseX + Math.sin(t * e.speed * slowMult + e.phase) * e.rangeX;
      e.mesh.position.x = e.x;
      e.mesh.position.y = e.y + Math.abs(Math.sin(t * 4 * slowMult + e.phase)) * 0.4;

      const dist = Math.hypot(playerPos.x - e.x, playerPos.y + 1 - e.y, playerPos.z - e.z);
      if (dist < 1.5 && invulnTimer <= 0 && !input.shieldActive) {
        if (playerVel.y < -1 && playerPos.y > e.y) {
          e.alive = false;
          e.mesh.visible = false;
          playerVel.y = 10;
          spawnParticles3D(e.x, e.y, e.z, e.color, 16);
          if (callbacks.onEnemyDefeat) callbacks.onEnemyDefeat();
        } else {
          invulnTimer = 1.6;
          playerVel.y = 7;
          if (callbacks.onHurt) callbacks.onHurt();
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.vy -= 14 * dt;
      pt.life -= dt;
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life));
      if (pt.life <= 0) {
        scene.remove(pt.mesh);
        particles.splice(i, 1);
      }
    }

    if (playerPos.z <= goalZ) {
      active = false;
      if (callbacks.onWin) callbacks.onWin();
      return;
    }

    camera.position.x += (playerPos.x * 0.7 - camera.position.x) * 0.1;
    camera.position.y += (playerPos.y + 5.2 - camera.position.y) * 0.1;
    camera.position.z += (playerPos.z + 10.5 - camera.position.z) * 0.1;
    camera.lookAt(playerPos.x * 0.5, playerPos.y + 1.5, playerPos.z - 6);

    renderer.render(scene, camera);
  }

  return { start, stop, shootMagic, updateFrames, triggerBabaShockwave };
})();
