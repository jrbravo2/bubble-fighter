/**
 * BUBBLE FIGHTER 2D - 3vs3 물총 슈팅 아레나 엔진 (엄폐 AI + 물방울 팡/헬프 + 물폭탄)
 */
(function () {
  const Config = window.BFConfig;
  const Logic = window.BFLogic;
  const Audio = window.BFAudio;

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const bottomBar = document.getElementById('bottom-bar');
  const killFeedEl = document.getElementById('kill-feed');
  const btnMobileFire = document.getElementById('btn-mobile-fire');

  const hpBarFill = document.getElementById('hp-bar-fill');
  const hpText = document.getElementById('hp-text');
  const myBangsEl = document.getElementById('my-bangs');
  const myHelpsEl = document.getElementById('my-helps');
  const scoreBlueEl = document.getElementById('score-blue');
  const scoreRedEl = document.getElementById('score-red');
  const timerTextEl = document.getElementById('timer-text');
  const ammoTextEl = document.getElementById('ammo-text');
  const reloadHintEl = document.getElementById('reload-hint');
  const btnBomb = document.getElementById('btn-bomb');
  const bombCdEl = document.getElementById('bomb-cd');
  const btnRoll = document.getElementById('btn-roll');
  const rollCdEl = document.getElementById('roll-cd');
  const btnMute = document.getElementById('btn-mute');
  const btnPause = document.getElementById('btn-pause');

  const screenStart = document.getElementById('screen-start');
  const screenPause = document.getElementById('screen-pause');
  const screenResult = document.getElementById('screen-result');
  const weaponSlots = Array.from(document.querySelectorAll('.w-slot'));

  let stats = loadStats();
  function loadStats() {
    try {
      const raw = localStorage.getItem(Logic.SAVE_KEY);
      return raw ? { ...Logic.defaultStats(), ...JSON.parse(raw) } : Logic.defaultStats();
    } catch {
      return Logic.defaultStats();
    }
  }
  function saveStats() {
    try {
      localStorage.setItem(Logic.SAVE_KEY, JSON.stringify(stats));
    } catch {}
    renderStartStats();
  }
  function renderStartStats() {
    document.getElementById('st-wins').textContent = stats.wins;
    document.getElementById('st-losses').textContent = stats.losses;
    document.getElementById('st-bangs').textContent = stats.totalBangs;
    document.getElementById('st-helps').textContent = stats.totalHelps;
  }

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // 입력 상태
  const keys = new Set();
  const mouse = { x: viewW / 2, y: viewH / 2, down: false };
  const joy = { active: false, id: null, ox: 0, oy: 0, cx: 0, cy: 0, dx: 0, dy: 0, maxR: 54 };
  let mobileFireHeld = false;

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (game.mode === 'playing') {
      if (e.code === 'Digit1') switchWeapon('rifle');
      else if (e.code === 'Digit2') switchWeapon('shotgun');
      else if (e.code === 'Digit3') switchWeapon('sniper');
      else if (e.code === 'KeyR') startReload(game.player);
      else if (e.code === 'Space') {
        e.preventDefault();
        triggerRoll(game.player);
      } else if (e.code === 'KeyE' || e.code === 'KeyQ') {
        throwWaterBomb(game.player, getPlayerAimWorld());
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        pauseMatch();
      }
    } else if (game.mode === 'paused' && (e.code === 'KeyP' || e.code === 'Escape')) {
      resumeMatch();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  window.addEventListener('wheel', (e) => {
    if (game.mode !== 'playing') return;
    const order = ['rifle', 'shotgun', 'sniper'];
    const idx = order.indexOf(game.player.weaponId);
    const next = order[(idx + (e.deltaY > 0 ? 1 : 2)) % order.length];
    switchWeapon(next);
  });

  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (game.mode !== 'playing') return;
    Audio.unlock();
    if (e.button === 0) mouse.down = true;
    else if (e.button === 2) throwWaterBomb(game.player, getPlayerAimWorld());
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // 모바일 터치 이동 조이스틱
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || game.mode !== 'playing') return;
    Audio.unlock();
    if (joy.active) return;
    joy.active = true;
    joy.id = e.pointerId;
    joy.ox = e.clientX;
    joy.oy = e.clientY;
    joy.cx = e.clientX;
    joy.cy = e.clientY;
    joy.dx = 0;
    joy.dy = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!joy.active || e.pointerId !== joy.id) return;
    const dx = e.clientX - joy.ox;
    const dy = e.clientY - joy.oy;
    const d = Math.hypot(dx, dy);
    const c = Math.min(d, joy.maxR);
    if (d > 4) {
      joy.dx = (dx / d) * (c / joy.maxR);
      joy.dy = (dy / d) * (c / joy.maxR);
      joy.cx = joy.ox + (dx / d) * c;
      joy.cy = joy.oy + (dy / d) * c;
    } else {
      joy.dx = 0;
      joy.dy = 0;
    }
  });
  function stopJoy(e) {
    if (!joy.active || (e && e.pointerId !== joy.id)) return;
    joy.active = false;
    joy.id = null;
    joy.dx = 0;
    joy.dy = 0;
  }
  canvas.addEventListener('pointerup', stopJoy);
  canvas.addEventListener('pointercancel', stopJoy);

  // 게임 상태
  let game = createMatchState();

  function createUnit(id, name, team, isPlayer, spawnIdx, weaponId) {
    const sp = Config.ARENA.spawns[team][spawnIdx];
    const w = Config.WEAPONS[weaponId];
    return {
      id,
      name,
      team,
      isPlayer,
      spawnIdx,
      x: sp.x,
      y: sp.y,
      radius: Config.UNIT.radius,
      aimAngle: team === 'blue' ? 0 : Math.PI,
      hp: Config.UNIT.maxHp,
      maxHp: Config.UNIT.maxHp,
      state: 'alive', // alive | bubbled | respawning
      bubbleTimer: 0,
      respawnTimer: 0,
      weaponId,
      ammo: {
        rifle: Config.WEAPONS.rifle.magSize,
        shotgun: Config.WEAPONS.shotgun.magSize,
        sniper: Config.WEAPONS.sniper.magSize,
      },
      fireCd: 0,
      reloadTimer: 0,
      rollTimer: 0,
      rollCd: 0,
      rollDirX: 1,
      rollDirY: 0,
      bombCd: 0,
      hitFlash: 0,
      aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
      aiStrafeTimer: 1 + Math.random() * 1.5,
      weaponColor: w.color,
    };
  }

  function createMatchState() {
    const player = createUnit('p1', '나 (블루)', 'blue', true, 1, 'rifle');
    const units = [
      player,
      createUnit('b2', '블루-다오', 'blue', false, 0, 'shotgun'),
      createUnit('b3', '블루-배찌', 'blue', false, 2, 'sniper'),
      createUnit('r1', '레드-디지니', 'red', false, 0, 'rifle'),
      createUnit('r2', '레드-우니', 'red', false, 1, 'shotgun'),
      createUnit('r3', '레드-케피', 'red', false, 2, 'sniper'),
    ];
    return {
      mode: 'start', // start | playing | paused | result
      timeLeft: Config.MATCH.durationSec,
      score: { blue: 0, red: 0 },
      myBangs: 0,
      myHelps: 0,
      camX: player.x - viewW / 2,
      camY: player.y - viewH / 2,
      shakeTime: 0,
      shakeMag: 0,
      player,
      units,
      bullets: [],
      bombs: [],
      particles: [],
      popups: [],
      feeds: [],
    };
  }

  function startMatch() {
    Audio.unlock();
    game = createMatchState();
    game.mode = 'playing';
    screenStart.classList.add('hidden');
    screenPause.classList.add('hidden');
    screenResult.classList.add('hidden');
    hud.classList.remove('hidden');
    bottomBar.classList.remove('hidden');
    killFeedEl.classList.remove('hidden');
    if (isTouchDevice) btnMobileFire.classList.remove('hidden');
    updateWeaponSlotsUI();
    updateHud();
    addPopup(game.player.x, game.player.y - 34, 'START! 물방울 팡!!', '#0284c7');
  }

  function pauseMatch() {
    if (game.mode !== 'playing') return;
    game.mode = 'paused';
    mouse.down = false;
    screenPause.classList.remove('hidden');
  }

  function resumeMatch() {
    if (game.mode !== 'paused') return;
    game.mode = 'playing';
    screenPause.classList.add('hidden');
  }

  function goHome() {
    game.mode = 'start';
    mouse.down = false;
    screenPause.classList.add('hidden');
    screenResult.classList.add('hidden');
    hud.classList.add('hidden');
    bottomBar.classList.add('hidden');
    killFeedEl.classList.add('hidden');
    btnMobileFire.classList.add('hidden');
    screenStart.classList.remove('hidden');
    renderStartStats();
  }

  function switchWeapon(weaponId) {
    const p = game.player;
    if (!Config.WEAPONS[weaponId] || p.weaponId === weaponId) return;
    p.weaponId = weaponId;
    p.reloadTimer = 0;
    updateWeaponSlotsUI();
  }

  function updateWeaponSlotsUI() {
    weaponSlots.forEach((el) => {
      el.classList.toggle('active', el.dataset.weapon === game.player.weaponId);
    });
  }

  function startReload(u) {
    const w = Config.WEAPONS[u.weaponId];
    if (u.reloadTimer > 0 || u.ammo[u.weaponId] >= w.magSize) return;
    u.reloadTimer = w.reloadTime;
    if (u.isPlayer) Audio.reload();
  }

  function triggerRoll(u) {
    if (u.state !== 'alive' || u.rollCd > 0 || u.rollTimer > 0) return;
    let dx = Math.cos(u.aimAngle);
    let dy = Math.sin(u.aimAngle);
    if (u.isPlayer) {
      const mv = getPlayerMoveInput();
      if (Math.hypot(mv.x, mv.y) > 0.1) {
        dx = mv.x;
        dy = mv.y;
      }
    }
    const n = Logic.normalize(dx, dy);
    u.rollDirX = n.x;
    u.rollDirY = n.y;
    u.rollTimer = Config.UNIT.rollDuration;
    u.rollCd = Config.UNIT.rollCooldown;
    if (u.isPlayer) Audio.roll();
    spawnSplash(u.x, u.y, '#bae6fd', 8, 120);
  }

  function throwWaterBomb(u, targetPos) {
    if (u.state !== 'alive' || u.bombCd > 0) return;
    u.bombCd = Config.MATCH.bombCooldown;
    const dx = targetPos.x - u.x;
    const dy = targetPos.y - u.y;
    const d = Math.min(Config.WATER_BOMB.maxThrowDist, Math.hypot(dx, dy));
    const n = Logic.normalize(dx, dy);
    const tx = Logic.clamp(u.x + n.x * d, 40, Config.ARENA.width - 40);
    const ty = Logic.clamp(u.y + n.y * d, 40, Config.ARENA.height - 40);

    game.bombs.push({
      team: u.team,
      owner: u,
      startX: u.x,
      startY: u.y,
      targetX: tx,
      targetY: ty,
      t: 0,
      duration: Config.WATER_BOMB.fuseTime,
    });
    if (u.isPlayer) Audio.roll();
  }

  function fireWeapon(u) {
    if (u.state !== 'alive' || u.fireCd > 0 || u.reloadTimer > 0 || u.rollTimer > 0) return;
    const w = Config.WEAPONS[u.weaponId];
    if (u.ammo[u.weaponId] <= 0) {
      startReload(u);
      return;
    }

    u.ammo[u.weaponId] -= 1;
    u.fireCd = w.fireRate;

    for (let i = 0; i < w.pellets; i++) {
      const spread = (Math.random() - 0.5) * w.spread;
      const a = u.aimAngle + spread;
      const muzzleX = u.x + Math.cos(a) * (u.radius + 8);
      const muzzleY = u.y + Math.sin(a) * (u.radius + 8);
      game.bullets.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * w.speed,
        vy: Math.sin(a) * w.speed,
        distLeft: w.range,
        radius: w.bulletRadius,
        damage: w.damage,
        team: u.team,
        owner: u,
        color: u.team === 'blue' ? w.color : '#fb7185',
      });
    }

    if (u.isPlayer) {
      if (w.id === 'rifle') Audio.shootRifle();
      else if (w.id === 'shotgun') Audio.shootShotgun();
      else Audio.shootSniper();
    }
    if (u.ammo[u.weaponId] <= 0) startReload(u);
  }

  function getPlayerMoveInput() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (x !== 0 || y !== 0) return Logic.normalize(x, y);
    if (joy.active) return { x: joy.dx, y: joy.dy };
    return { x: 0, y: 0 };
  }

  function getPlayerAimWorld() {
    return { x: mouse.x + game.camX, y: mouse.y + game.camY };
  }

  function spawnSplash(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.8) * speed;
      game.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2.5 + Math.random() * 3.5,
        color,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
      });
    }
  }

  function addPopup(x, y, text, color) {
    game.popups.push({ x, y, vy: -46, text, color, life: 0.85, maxLife: 0.85 });
  }

  function pushFeed(text, kind) {
    game.feeds.unshift({ text, kind, life: 4.0 });
    if (game.feeds.length > 5) game.feeds.pop();
    renderFeeds();
  }

  function renderFeeds() {
    killFeedEl.innerHTML = game.feeds
      .map((f) => `<div class="feed-item ${f.kind}">${f.text}</div>`)
      .join('');
  }

  function addShake(dur, mag) {
    game.shakeTime = Math.max(game.shakeTime, dur);
    game.shakeMag = Math.max(game.shakeMag, mag);
  }

  // AI 전술 로직: 1) 가까운 물방울(적 팡 / 아군 헬프) 우선 달려감 2) 교전 및 스트레이프
  function updateAI(u, dt) {
    u.aiStrafeTimer -= dt;
    if (u.aiStrafeTimer <= 0) {
      u.aiStrafeTimer = 0.9 + Math.random() * 1.4;
      u.aiStrafeDir *= -1;
    }

    if (u.state === 'bubbled') {
      // 물방울에 갇히면 가장 가까운 아군 쪽으로 천천히 도망
      let nearestAlly = null;
      let bestD = Infinity;
      for (const other of game.units) {
        if (other.id === u.id || other.team !== u.team || other.state !== 'alive') continue;
        const d = Logic.dist(u.x, u.y, other.x, other.y);
        if (d < bestD) {
          bestD = d;
          nearestAlly = other;
        }
      }
      if (nearestAlly) {
        const n = Logic.normalize(nearestAlly.x - u.x, nearestAlly.y - u.y);
        const pos = Logic.resolveArenaPosition(
          u.x + n.x * Config.UNIT.bubbledSpeed * dt,
          u.y + n.y * Config.UNIT.bubbledSpeed * dt,
          u.radius
        );
        u.x = pos.x;
        u.y = pos.y;
      }
      return;
    }

    if (u.state !== 'alive') return;

    // 1순위: 물방울에 갇힌 아군 구출(헬프) 또는 적 처치(팡)
    let bubbleTarget = null;
    let bubbleDist = 420;
    for (const other of game.units) {
      if (other.state !== 'bubbled') continue;
      const d = Logic.dist(u.x, u.y, other.x, other.y);
      if (d < bubbleDist) {
        bubbleDist = d;
        bubbleTarget = other;
      }
    }

    if (bubbleTarget) {
      const n = Logic.normalize(bubbleTarget.x - u.x, bubbleTarget.y - u.y);
      u.aimAngle = Math.atan2(n.y, n.x);
      const pos = Logic.resolveArenaPosition(
        u.x + n.x * Config.UNIT.speed * 0.96 * dt,
        u.y + n.y * Config.UNIT.speed * 0.96 * dt,
        u.radius
      );
      u.x = pos.x;
      u.y = pos.y;
      return;
    }

    // 2순위: 가장 가까운 생존 적 탐색
    let enemy = null;
    let bestD = Infinity;
    for (const other of game.units) {
      if (other.team === u.team || other.state !== 'alive') continue;
      const d = Logic.dist(u.x, u.y, other.x, other.y);
      if (d < bestD) {
        bestD = d;
        enemy = other;
      }
    }
    if (!enemy) return;

    const dx = enemy.x - u.x;
    const dy = enemy.y - u.y;
    const n = Logic.normalize(dx, dy);
    u.aimAngle = Math.atan2(dy, dx);

    const canSee = Logic.hasLineOfSight(u.x, u.y, enemy.x, enemy.y);
    const w = Config.WEAPONS[u.weaponId];
    const idealDist = u.weaponId === 'shotgun' ? 160 : u.weaponId === 'sniper' ? 420 : 280;

    let moveX = 0;
    let moveY = 0;
    if (!canSee || bestD > idealDist + 50) {
      // 접근 + 살짝 측면 이동으로 장애물 우회
      moveX = n.x + -n.y * 0.45 * u.aiStrafeDir;
      moveY = n.y + n.x * 0.45 * u.aiStrafeDir;
    } else if (bestD < idealDist - 60) {
      // 거리 벌리기 + 좌우 스트레이프
      moveX = -n.x * 0.7 + -n.y * 0.7 * u.aiStrafeDir;
      moveY = -n.y * 0.7 + n.x * 0.7 * u.aiStrafeDir;
    } else {
      // 교전 중 좌우 무빙
      moveX = -n.y * u.aiStrafeDir;
      moveY = n.x * u.aiStrafeDir;
    }

    const mn = Logic.normalize(moveX, moveY);
    const pos = Logic.resolveArenaPosition(
      u.x + mn.x * Config.UNIT.speed * 0.86 * dt,
      u.y + mn.y * Config.UNIT.speed * 0.86 * dt,
      u.radius
    );
    u.x = pos.x;
    u.y = pos.y;

    if (canSee && bestD <= w.range * 0.95) {
      fireWeapon(u);
    } else if (!canSee && bestD < 320 && u.bombCd <= 0 && Math.random() < 0.015) {
      throwWaterBomb(u, { x: enemy.x, y: enemy.y });
    }
  }

  function update(dt) {
    if (game.mode !== 'playing') return;

    game.timeLeft = Math.max(0, game.timeLeft - dt);
    if (game.shakeTime > 0) game.shakeTime = Math.max(0, game.shakeTime - dt);

    // 킬피드 수명
    let feedChanged = false;
    for (let i = game.feeds.length - 1; i >= 0; i--) {
      game.feeds[i].life -= dt;
      if (game.feeds[i].life <= 0) {
        game.feeds.splice(i, 1);
        feedChanged = true;
      }
    }
    if (feedChanged) renderFeeds();

    // 모든 유닛 타이머 & 이동 업데이트
    for (const u of game.units) {
      if (u.fireCd > 0) u.fireCd -= dt;
      if (u.rollCd > 0) u.rollCd = Math.max(0, u.rollCd - dt);
      if (u.bombCd > 0) u.bombCd = Math.max(0, u.bombCd - dt);
      if (u.hitFlash > 0) u.hitFlash -= dt;

      if (u.reloadTimer > 0) {
        u.reloadTimer -= dt;
        if (u.reloadTimer <= 0) {
          u.ammo[u.weaponId] = Config.WEAPONS[u.weaponId].magSize;
        }
      }

      if (u.state === 'respawning') {
        u.respawnTimer -= dt;
        if (u.respawnTimer <= 0) {
          const sp = Config.ARENA.spawns[u.team][u.spawnIdx];
          u.x = sp.x;
          u.y = sp.y;
          u.hp = Config.UNIT.maxHp;
          u.state = 'alive';
          u.ammo[u.weaponId] = Config.WEAPONS[u.weaponId].magSize;
          spawnSplash(u.x, u.y, '#e0f2fe', 12, 130);
        }
        continue;
      }

      if (u.state === 'bubbled') {
        u.bubbleTimer -= dt;
        if (u.bubbleTimer <= 0) {
          // 시간 경과로 자력 탈출!
          u.state = 'alive';
          u.hp = Math.round(Config.UNIT.maxHp * 0.5);
          addPopup(u.x, u.y - 24, '탈출!', '#38bdf8');
          spawnSplash(u.x, u.y, '#bae6fd', 10, 120);
        }
      }

      if (u.isPlayer) {
        const mv = getPlayerMoveInput();
        if (u.state === 'alive') {
          if (u.rollTimer > 0) {
            u.rollTimer -= dt;
            const pos = Logic.resolveArenaPosition(
              u.x + u.rollDirX * Config.UNIT.rollSpeed * dt,
              u.y + u.rollDirY * Config.UNIT.rollSpeed * dt,
              u.radius
            );
            u.x = pos.x;
            u.y = pos.y;
          } else {
            const pos = Logic.resolveArenaPosition(
              u.x + mv.x * Config.UNIT.speed * dt,
              u.y + mv.y * Config.UNIT.speed * dt,
              u.radius
            );
            u.x = pos.x;
            u.y = pos.y;
          }

          if (isTouchDevice && mobileFireHeld) {
            // 모바일은 가장 가까운 적 자동 조준
            let target = null;
            let bestD = Infinity;
            for (const other of game.units) {
              if (other.team === u.team || other.state !== 'alive') continue;
              const d = Logic.dist(u.x, u.y, other.x, other.y);
              if (d < bestD) {
                bestD = d;
                target = other;
              }
            }
            if (target) u.aimAngle = Math.atan2(target.y - u.y, target.x - u.x);
            fireWeapon(u);
          } else {
            const aim = getPlayerAimWorld();
            u.aimAngle = Math.atan2(aim.y - u.y, aim.x - u.x);
            if (mouse.down) fireWeapon(u);
          }
        } else if (u.state === 'bubbled') {
          const pos = Logic.resolveArenaPosition(
            u.x + mv.x * Config.UNIT.bubbledSpeed * dt,
            u.y + mv.y * Config.UNIT.bubbledSpeed * dt,
            u.radius
          );
          u.x = pos.x;
          u.y = pos.y;
        }
      } else {
        updateAI(u, dt);
      }
    }

    // 물방울 접촉 판정 (적이면 팡!! / 아군이면 헬프!!)
    for (const actor of game.units) {
      if (actor.state !== 'alive') continue;
      for (const target of game.units) {
        if (actor.id === target.id || target.state !== 'bubbled') continue;
        if (Logic.dist(actor.x, actor.y, target.x, target.y) <= actor.radius + target.radius + 10) {
          const outcome = Logic.resolveBubbleContact(actor, target);
          if (outcome === 'bang') {
            game.score[actor.team] += 1;
            if (actor.isPlayer) game.myBangs += 1;
            Audio.bang();
            addShake(0.24, 7);
            spawnSplash(target.x, target.y, actor.team === 'blue' ? '#38bdf8' : '#fb7185', 24, 240);
            addPopup(target.x, target.y - 24, '팡!! (BANG)', actor.team === 'blue' ? '#0284c7' : '#e11d48');
            pushFeed(`${actor.name} 🫧 팡! ${target.name}`, actor.team);
          } else if (outcome === 'help') {
            if (actor.isPlayer) game.myHelps += 1;
            Audio.help();
            spawnSplash(target.x, target.y, '#4ade80', 16, 160);
            addPopup(target.x, target.y - 24, '헬프! (HELP)', '#16a34a');
            pushFeed(`${actor.name} 💚 헬프! ${target.name}`, 'help');
          }
        }
      }
    }

    // 물총 탄환 이동 및 충돌
    for (let i = game.bullets.length - 1; i >= 0; i--) {
      const b = game.bullets[i];
      const stepX = b.vx * dt;
      const stepY = b.vy * dt;
      b.x += stepX;
      b.y += stepY;
      b.distLeft -= Math.hypot(stepX, stepY);

      let remove = b.distLeft <= 0 ||
        b.x < Config.ARENA.wallThickness || b.x > Config.ARENA.width - Config.ARENA.wallThickness ||
        b.y < Config.ARENA.wallThickness || b.y > Config.ARENA.height - Config.ARENA.wallThickness;

      if (!remove) {
        for (const obs of Config.ARENA.obstacles) {
          if (Logic.pointInRect(b.x, b.y, obs)) {
            spawnSplash(b.x, b.y, '#bae6fd', 4, 80);
            remove = true;
            break;
          }
        }
      }

      if (!remove) {
        for (const u of game.units) {
          if (u.team === b.team || u.state !== 'alive' || u.rollTimer > 0) continue;
          if (Logic.dist(b.x, b.y, u.x, u.y) <= u.radius + b.radius) {
            const res = Logic.applyWaterDamage(u, b.damage);
            u.hitFlash = 0.08;
            spawnSplash(b.x, b.y, b.color, 6, 120);
            if (b.owner.isPlayer || u.isPlayer) Audio.hit();
            if (res.trapped) {
              Audio.bubbleTrap();
              addPopup(u.x, u.y - 26, '물방울!!', '#0284c7');
              spawnSplash(u.x, u.y, '#7dd3fc', 16, 150);
            }
            remove = true;
            break;
          }
        }
      }

      if (remove) game.bullets.splice(i, 1);
    }

    // 물폭탄 포물선 비행 및 폭발
    for (let i = game.bombs.length - 1; i >= 0; i--) {
      const bm = game.bombs[i];
      bm.t += dt;
      if (bm.t >= bm.duration) {
        Audio.bomb();
        addShake(0.22, 6);
        spawnSplash(bm.targetX, bm.targetY, '#38bdf8', 26, 250);
        for (const u of game.units) {
          if (u.team === bm.team || u.state !== 'alive' || u.rollTimer > 0) continue;
          const d = Logic.dist(bm.targetX, bm.targetY, u.x, u.y);
          if (d <= Config.WATER_BOMB.radius) {
            const dmg = Math.round(Config.WATER_BOMB.damage * (1 - (d / Config.WATER_BOMB.radius) * 0.4));
            const res = Logic.applyWaterDamage(u, dmg);
            u.hitFlash = 0.1;
            if (res.trapped) {
              Audio.bubbleTrap();
              addPopup(u.x, u.y - 26, '물방울!!', '#0284c7');
            }
          }
        }
        game.bombs.splice(i, 1);
      }
    }

    // 파티클 / 팝업
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.2, dt);
      pt.vy *= Math.pow(0.2, dt);
      pt.life -= dt;
      if (pt.life <= 0) game.particles.splice(i, 1);
    }
    for (let i = game.popups.length - 1; i >= 0; i--) {
      const pop = game.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) game.popups.splice(i, 1);
    }

    // 카메라 부드럽게 플레이어 추적
    const targetCamX = Logic.clamp(game.player.x - viewW / 2, -40, Math.max(-40, Config.ARENA.width - viewW + 40));
    const targetCamY = Logic.clamp(game.player.y - viewH / 2, -40, Math.max(-40, Config.ARENA.height - viewH + 40));
    game.camX += (targetCamX - game.camX) * Math.min(1, dt * 10);
    game.camY += (targetCamY - game.camY) * Math.min(1, dt * 10);

    updateHud();

    // 승패 판정
    const winner = Logic.checkMatchWinner(game.score.blue, game.score.red, game.timeLeft);
    if (winner) finishMatch(winner);
  }

  function finishMatch(winner) {
    game.mode = 'result';
    mouse.down = false;
    if (winner === 'blue') stats.wins += 1;
    else if (winner === 'red') stats.losses += 1;
    else stats.draws += 1;
    stats.totalBangs += game.myBangs;
    stats.totalHelps += game.myHelps;
    saveStats();

    const tag = document.getElementById('res-tag');
    const title = document.getElementById('res-title');
    const sub = document.getElementById('res-sub');

    if (winner === 'blue') {
      tag.className = 'tag';
      tag.textContent = 'VICTORY!';
      title.textContent = '🎉 블루팀 승리!';
      sub.textContent = '멋진 물총 에임과 팡 콤보로 아레나를 제패했습니다!';
    } else if (winner === 'red') {
      tag.className = 'tag lose';
      tag.textContent = 'DEFEAT';
      title.textContent = '레드팀 승리';
      sub.textContent = '엄폐물을 활용하고 샷건/물폭탄으로 다시 도전해 보세요!';
    } else {
      tag.className = 'tag';
      tag.textContent = 'DRAW';
      title.textContent = '무승부!';
      sub.textContent = '막상막하의 물총 대결이었습니다.';
    }

    document.getElementById('res-blue').textContent = game.score.blue;
    document.getElementById('res-red').textContent = game.score.red;
    document.getElementById('res-my-bangs').textContent = game.myBangs;
    document.getElementById('res-my-helps').textContent = game.myHelps;

    screenResult.classList.remove('hidden');
  }

  function updateHud() {
    const p = game.player;
    const w = Config.WEAPONS[p.weaponId];
    hpBarFill.style.width = `${(p.hp / p.maxHp) * 100}%`;
    hpBarFill.style.background = p.state === 'bubbled' ? '#38bdf8' : p.hp > 35 ? '#10b981' : '#e11d48';
    hpText.textContent = p.state === 'bubbled' ? '물방울!' : p.state === 'respawning' ? '부활중' : Math.ceil(p.hp);

    myBangsEl.textContent = game.myBangs;
    myHelpsEl.textContent = game.myHelps;
    scoreBlueEl.textContent = game.score.blue;
    scoreRedEl.textContent = game.score.red;
    timerTextEl.textContent = Logic.formatTime(game.timeLeft);

    if (p.reloadTimer > 0) {
      ammoTextEl.textContent = '재장전...';
      reloadHintEl.textContent = `${p.reloadTimer.toFixed(1)}s`;
    } else {
      ammoTextEl.textContent = `${p.ammo[p.weaponId]} / ${w.magSize}`;
      reloadHintEl.textContent = 'R 재장전';
    }

    if (p.bombCd > 0) {
      btnBomb.classList.add('cooling');
      bombCdEl.textContent = `${p.bombCd.toFixed(1)}s`;
    } else {
      btnBomb.classList.remove('cooling');
      bombCdEl.textContent = 'READY';
    }

    if (p.rollCd > 0) {
      btnRoll.classList.add('cooling');
      rollCdEl.textContent = `${p.rollCd.toFixed(1)}s`;
    } else {
      btnRoll.classList.remove('cooling');
      rollCdEl.textContent = 'READY';
    }
  }

  function render() {
    ctx.fillStyle = '#0c233a';
    ctx.fillRect(0, 0, viewW, viewH);

    let sx = 0;
    let sy = 0;
    if (game.shakeTime > 0) {
      sx = (Math.random() - 0.5) * game.shakeMag * 2;
      sy = (Math.random() - 0.5) * game.shakeMag * 2;
    }

    ctx.save();
    ctx.translate(-Math.round(game.camX + sx), -Math.round(game.camY + sy));

    // 밝은 워터파크 광장 타일 바닥
    const tile = 64;
    for (let y = 0; y < Config.ARENA.height; y += tile) {
      for (let x = 0; x < Config.ARENA.width; x += tile) {
        const even = ((x / tile) + (y / tile)) % 2 === 0;
        ctx.fillStyle = even ? '#f1f5f9' : '#e2e8f0';
        ctx.fillRect(x, y, tile, tile);
      }
    }

    // 블루 / 레드 진영 표시 영역 + 중앙선
    ctx.fillStyle = 'rgba(2, 132, 199, 0.12)';
    ctx.fillRect(Config.ARENA.wallThickness, Config.ARENA.wallThickness, 180, Config.ARENA.height - Config.ARENA.wallThickness * 2);
    ctx.fillStyle = 'rgba(225, 29, 72, 0.12)';
    ctx.fillRect(Config.ARENA.width - Config.ARENA.wallThickness - 180, Config.ARENA.wallThickness, 180, Config.ARENA.height - Config.ARENA.wallThickness * 2);

    ctx.strokeStyle = 'rgba(14, 165, 233, 0.35)';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(Config.ARENA.width / 2, Config.ARENA.wallThickness);
    ctx.lineTo(Config.ARENA.width / 2, Config.ARENA.height - Config.ARENA.wallThickness);
    ctx.stroke();
    ctx.setLineDash([]);

    // 외곽 벽
    ctx.fillStyle = '#0369a1';
    const wt = Config.ARENA.wallThickness;
    ctx.fillRect(0, 0, Config.ARENA.width, wt);
    ctx.fillRect(0, Config.ARENA.height - wt, Config.ARENA.width, wt);
    ctx.fillRect(0, 0, wt, Config.ARENA.height);
    ctx.fillRect(Config.ARENA.width - wt, 0, wt, Config.ARENA.height);

    // 엄폐물 (입체감 있는 나무 상자 / 블루 워터월)
    for (const obs of Config.ARENA.obstacles) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(obs.x + 6, obs.y + 8, obs.w, obs.h);

      if (obs.kind === 'crate') {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 14);
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 3;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      } else {
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(obs.x + 5, obs.y + 5, obs.w - 10, obs.h - 12);
        ctx.strokeStyle = '#075985';
        ctx.lineWidth = 3;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
      }
    }

    // 날아가는 물폭탄 + 착탄 예고 원
    for (const bm of game.bombs) {
      const p = bm.t / bm.duration;
      const bx = bm.startX + (bm.targetX - bm.startX) * p;
      const by = bm.startY + (bm.targetY - bm.startY) * p - Math.sin(p * Math.PI) * 75;

      ctx.strokeStyle = 'rgba(2, 132, 199, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bm.targetX, bm.targetY, Config.WATER_BOMB.radius * p, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(bx - 3, by - 3, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 물총 탄환
    for (const b of game.bullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x - 1.5, b.y - 1.5, b.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 유닛 (플레이어 & AI)
    for (const u of game.units) {
      if (u.state === 'respawning') continue;

      // 바닥 그림자
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(u.x, u.y + 16, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const teamMain = u.team === 'blue' ? '#0284c7' : '#e11d48';
      const teamLight = u.team === 'blue' ? '#7dd3fc' : '#fda4af';

      // 물총 포신
      if (u.state === 'alive') {
        ctx.save();
        ctx.translate(u.x, u.y);
        ctx.rotate(u.aimAngle);
        ctx.fillStyle = '#334155';
        ctx.fillRect(8, -4, u.weaponId === 'sniper' ? 24 : 17, 8);
        ctx.fillStyle = teamLight;
        ctx.fillRect(10, -2, 10, 4);
        ctx.restore();
      }

      // 캐릭터 본체
      ctx.save();
      if (u.rollTimer > 0) ctx.globalAlpha = 0.65;
      ctx.fillStyle = u.hitFlash > 0 ? '#ffffff' : teamMain;
      ctx.beginPath();
      ctx.arc(u.x, u.y, u.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = u.isPlayer ? '#facc15' : '#0f172a';
      ctx.lineWidth = u.isPlayer ? 3.5 : 2.5;
      ctx.stroke();

      // 귀여운 얼굴(눈)
      const ex = Math.cos(u.aimAngle) * 5;
      const ey = Math.sin(u.aimAngle) * 5;
      ctx.fillStyle = '#ffefe5';
      ctx.beginPath();
      ctx.arc(u.x + ex * 0.4, u.y + ey * 0.4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(u.x + ex * 0.8 - 3, u.y + ey * 0.8 - 1, 2.1, 0, Math.PI * 2);
      ctx.arc(u.x + ex * 0.8 + 3, u.y + ey * 0.8 - 1, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 물방울 갇힘 연출 (반짝이는 큰 투명 비눗방울!)
      if (u.state === 'bubbled') {
        const pulse = 1 + Math.sin(performance.now() * 0.01) * 0.06;
        const br = 31 * pulse;
        ctx.save();
        ctx.fillStyle = u.team === 'blue' ? 'rgba(56, 189, 248, 0.35)' : 'rgba(251, 113, 133, 0.35)';
        ctx.beginPath();
        ctx.arc(u.x, u.y, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();

        // 비눗방울 하이라이트
        ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.beginPath();
        ctx.ellipse(u.x - 10, u.y - 11, 7, 4, -0.6, 0, Math.PI * 2);
        ctx.fill();

        // 남은 탈출 시간 표시 & 팡/헬프 안내
        ctx.font = '900 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = u.team === 'blue' ? '#15803d' : '#e11d48';
        const hint = u.team === 'blue' ? `HELP! (${u.bubbleTimer.toFixed(1)}s)` : `팡!! (${u.bubbleTimer.toFixed(1)}s)`;
        ctx.fillText(hint, u.x, u.y - 36);
        ctx.restore();
      } else {
        // 체력바 & 이름표
        const bw = 36;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
        ctx.fillRect(u.x - bw / 2, u.y - 28, bw, 5);
        ctx.fillStyle = u.team === 'blue' ? '#38bdf8' : '#fb7185';
        ctx.fillRect(u.x - bw / 2, u.y - 28, bw * (u.hp / u.maxHp), 5);

        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(u.name, u.x, u.y - 32);
      }
    }

    // 물보라 파티클
    for (const pt of game.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 팡 / 헬프 팝업 텍스트
    ctx.font = '900 16px sans-serif';
    ctx.textAlign = 'center';
    for (const pop of game.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 모바일 조이스틱
    if (joy.active && game.mode === 'playing') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joy.ox, joy.oy, joy.maxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56,189,248,0.75)';
      ctx.beginPath();
      ctx.arc(joy.cx, joy.cy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // 버튼 이벤트
  document.getElementById('btn-start').addEventListener('click', startMatch);
  document.getElementById('btn-rematch').addEventListener('click', startMatch);
  document.getElementById('btn-restart').addEventListener('click', startMatch);
  document.getElementById('btn-resume').addEventListener('click', resumeMatch);
  document.getElementById('btn-home').addEventListener('click', goHome);
  document.getElementById('btn-result-home').addEventListener('click', goHome);

  weaponSlots.forEach((btn) => {
    btn.addEventListener('click', () => switchWeapon(btn.dataset.weapon));
  });
  btnBomb.addEventListener('click', () => throwWaterBomb(game.player, getPlayerAimWorld()));
  btnRoll.addEventListener('click', () => triggerRoll(game.player));
  btnPause.addEventListener('click', () => {
    if (game.mode === 'playing') pauseMatch();
    else if (game.mode === 'paused') resumeMatch();
  });
  btnMute.addEventListener('click', () => {
    btnMute.textContent = Audio.toggleMute() ? '🔇' : '🔊';
  });

  btnMobileFire.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    Audio.unlock();
    mobileFireHeld = true;
  });
  btnMobileFire.addEventListener('pointerup', () => (mobileFireHeld = false));
  btnMobileFire.addEventListener('pointercancel', () => (mobileFireHeld = false));

  renderStartStats();
})();
