/* =========================================================
   Level 4: 3D Crystal World (Three.js)
   Full 3D adventure with Magic Star Wand weapon!
   ========================================================= */

window.Level3D = (function () {
  let container = null;
  let renderer, scene, camera;
  let active = false;
  let animId = null;
  let lastTime = 0;

  let playerGroup, playerMesh, wandMesh, wandTip;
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
  let goalZ = -110;
  let callbacks = {};

  function createPlatform(x, y, z, w, h, d, color = 0xa855f7, moveX = 0) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.35,
      metalness: 0.15
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y - h / 2, z);
    mesh.receiveShadow = true;

    // Glowing top trim
    const topGeo = new THREE.BoxGeometry(w + 0.1, 0.2, d + 0.1);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: color,
      emissiveIntensity: 0.35
    });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.y = h / 2;
    mesh.add(topMesh);

    scene.add(mesh);
    platforms.push({ mesh, x, y, z, w, h, d, baseX: x, moveX });
  }

  function createStar(x, y, z) {
    const geo = new THREE.OctahedronGeometry(0.65, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.6,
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

    // Cute eyes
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

  function createGoalCastle(z) {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(7, 6, 5),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 })
    );
    base.position.y = 3;
    group.add(base);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(5.5, 4.5, 4),
      new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xf59e0b, emissiveIntensity: 0.3 })
    );
    roof.position.y = 8.2;
    roof.rotation.y = Math.PI / 4;
    group.add(roof);

    // Glowing portal door
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 3.4, 0.4),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    door.position.set(0, 1.7, 2.5);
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
        vx: (Math.random() - 0.5) * 8,
        vy: Math.random() * 6 + 2,
        vz: (Math.random() - 0.5) * 8,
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

  function buildPlayer(heroFrames) {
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

    // 3D Magic Star Wand held on her right side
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

    // Soft shadow disc under player
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.7, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.05;
    playerGroup.add(shadow);

    scene.add(playerGroup);
  }

  function updateFrames(heroFrames) {
    if (!playerMesh || !heroFrames) return;
    buildFrameTextures(heroFrames);
    playerMesh.material.map = frameTextures.idle;
    playerMesh.material.needsUpdate = true;
  }

  function shootMagic() {
    if (!active || shootCooldown > 0) return;
    shootCooldown = 0.28;
    if (callbacks.onShoot) callbacks.onShoot();

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 0),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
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

  function start(containerEl, heroFrames, cbs) {
    stop();
    container = containerEl;
    callbacks = cbs || {};
    container.innerHTML = '';

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1e1b4b);
    scene.fog = new THREE.FogExp2(0x1e1b4b, 0.014);

    camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 200);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const dirLight = new THREE.DirectionalLight(0xfff5d6, 0.9);
    dirLight.position.set(15, 30, 20);
    scene.add(dirLight);

    // Starry sky background
    const starGeo = new THREE.BufferGeometry();
    const starVerts = [];
    for (let i = 0; i < 300; i++) {
      starVerts.push((Math.random() - 0.5) * 160, Math.random() * 60 + 5, -Math.random() * 160 + 20);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.5 })));

    // Reset arrays
    platforms = [];
    stars = [];
    enemies = [];
    projectiles = [];
    particles = [];

    // Build 3D Crystal Path
    createPlatform(0, 0, 0, 10, 1.5, 16, 0x8b5cf6);
    createPlatform(0, 0.5, -18, 8, 1.5, 14, 0xec4899);
    createPlatform(0, 1.2, -35, 7, 1.5, 12, 0x38bdf8, 3.5);
    createPlatform(0, 1.8, -52, 9, 1.5, 16, 0xa855f7);
    createPlatform(0, 2.2, -70, 7, 1.5, 12, 0x10b981, -3.5);
    createPlatform(0, 2.5, -88, 9, 1.5, 16, 0xf472b6);
    createPlatform(0, 0, -108, 12, 1.5, 16, 0xffd166);
    createGoalCastle(-112);

    // Stars along the 3D path
    [-6, -14, -20, -32, -38, -48, -54, -68, -74, -84, -92, -102].forEach((z, i) => {
      createStar((i % 3 - 1) * 2.2, 3.2 + (i % 2) * 0.8, z);
    });

    // 3D Slime Enemies
    createEnemy(0, 0.5, -18, 3, 0xff4d6d);
    createEnemy(0, 1.8, -50, 3.5, 0xa855f7);
    createEnemy(0, 1.8, -56, 3.5, 0xef4444);
    createEnemy(0, 2.5, -86, 3.5, 0xec4899);
    createEnemy(0, 2.5, -92, 3.5, 0x8b5cf6);

    // Player
    buildPlayer(heroFrames);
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
    if (shootCooldown > 0) shootCooldown -= dt;
    if (invulnTimer > 0) invulnTimer -= dt;

    // Moving platforms
    const t = now * 0.001;
    for (const p of platforms) {
      if (p.moveX) {
        const newX = p.baseX + Math.sin(t * 1.3) * p.moveX;
        const dx = newX - p.x;
        p.x = newX;
        p.mesh.position.x = newX;
        if (onGround && Math.abs(playerPos.z - p.z) < p.d / 2 && Math.abs(playerPos.y - p.y) < 0.4) {
          playerPos.x += dx;
        }
      }
    }

    // Player movement
    const speed = 11;
    let mx = 0, mz = 0;
    if (input.left) mx -= 1;
    if (input.right) mx += 1;
    if (input.up) mz -= 1;
    if (input.down) mz += 1;

    playerVel.x = mx * speed;
    playerVel.z = mz * speed;

    if (input.jumpPressed) {
      if (onGround) {
        playerVel.y = 12.5;
        onGround = false;
        jumpsLeft = 1;
        if (callbacks.onJump) callbacks.onJump(false);
      } else if (jumpsLeft > 0) {
        playerVel.y = 11.5;
        jumpsLeft--;
        if (callbacks.onJump) callbacks.onJump(true);
        spawnParticles3D(playerPos.x, playerPos.y, playerPos.z, 0xffd166, 8);
      }
    }

    if (input.attackPressed) {
      shootMagic();
    }

    // Gravity
    playerVel.y -= 28 * dt;
    const prevY = playerPos.y;
    playerPos.x += playerVel.x * dt;
    playerPos.y += playerVel.y * dt;
    playerPos.z += playerVel.z * dt;

    // Platform collision
    onGround = false;
    for (const p of platforms) {
      if (
        Math.abs(playerPos.x - p.x) < p.w / 2 + 0.4 &&
        Math.abs(playerPos.z - p.z) < p.d / 2 + 0.4 &&
        playerVel.y <= 0 &&
        prevY >= p.y - 0.3 &&
        playerPos.y <= p.y + 0.1
      ) {
        playerPos.y = p.y;
        playerVel.y = 0;
        onGround = true;
        jumpsLeft = 2;
      }
    }

    // Fall rescue
    if (playerPos.y < -12) {
      if (callbacks.onHurt) callbacks.onHurt();
      playerPos.x = 0;
      playerPos.y = 4;
      playerPos.z = Math.min(3, playerPos.z + 10);
      playerVel.y = 0;
    }

    // Update Player Mesh & Multi-Frame Animation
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

    // Stars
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

    // Projectiles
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
        if (d < 1.5) {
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

    // Enemies
    for (const e of enemies) {
      if (!e.alive) continue;
      e.x = e.baseX + Math.sin(t * e.speed + e.phase) * e.rangeX;
      e.mesh.position.x = e.x;
      e.mesh.position.y = e.y + Math.abs(Math.sin(t * 4 + e.phase)) * 0.4;

      const dist = Math.hypot(playerPos.x - e.x, playerPos.y + 1 - e.y, playerPos.z - e.z);
      if (dist < 1.5 && invulnTimer <= 0) {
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

    // Particles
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

    // Goal check
    if (playerPos.z <= goalZ) {
      active = false;
      if (callbacks.onWin) callbacks.onWin();
      return;
    }

    // Smooth 3rd-person camera
    camera.position.x += (playerPos.x * 0.7 - camera.position.x) * 0.1;
    camera.position.y += (playerPos.y + 5.2 - camera.position.y) * 0.1;
    camera.position.z += (playerPos.z + 10.5 - camera.position.z) * 0.1;
    camera.lookAt(playerPos.x * 0.5, playerPos.y + 1.5, playerPos.z - 6);

    renderer.render(scene, camera);
  }

  return { start, stop, shootMagic, updateFrames };
})();
