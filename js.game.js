/* =========================================================
   GHOST IN THE MACHINE — Game Engine
   Top-down stealth sandbox. Possess IoT devices, cause chaos.
   ========================================================= */
(function () {
  const user = Store.get('gitm_user');
  if (!user) { window.location.href = 'index.html'; return; }

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const TILE = 40;
  const COLS = W / TILE;   // 24
  const ROWS = H / TILE;   // 15

  // HUD refs
  const energyBar = document.getElementById('energyBar');
  const chaosVal = document.getElementById('chaosVal');
  const timeVal = document.getElementById('timeVal');
  const statusText = document.getElementById('statusText');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayMsg = document.getElementById('overlayMsg');
  const overlayPrimary = document.getElementById('overlayPrimary');
  const overlaySecondary = document.getElementById('overlaySecondary');

  // ---------- Level data ----------
  // 0 = floor, 1 = wall, 2 = exit zone
  const level = [
    "111111111111111111111111",
    "100000000100000000000001",
    "101111000100111111011101",
    "101000000100100001010001",
    "101011110000100001010101",
    "100010000011100000010101",
    "111010111010001111010101",
    "100000100010001000000101",
    "101110101110001011111101",
    "101000000000001000000001",
    "101011111111101011111101",
    "100000000000100000000001",
    "101111111110101111111101",
    "100000000000000000000021",
    "111111111111111111111111",
  ];

  // ---------- Entities ----------
  const ghost = { x: 60, y: 60, r: 10, energy: 100, maxEnergy: 100, possessing: null };
  const mouse = { x: 0, y: 0 };

  // Devices: {type, x, y, w, h, color, cooldown, active, ...}
  const devices = [
    { type: 'cam',  x: 40,  y: 120, w: 30, h: 30, color: '#ff3cac', cd: 0, active: false, label: 'CAM-01' },
    { type: 'coffee', x: 200, y: 200, w: 30, h: 30, color: '#ff9a3c', cd: 0, active: false, label: 'COFFEE' },
    { type: 'fridge', x: 360, y: 80, w: 30, h: 40, color: '#00e5ff', cd: 0, active: false, label: 'FRIDGE' },
    { type: 'vac',  x: 520, y: 320, w: 34, h: 34, color: '#39ff88', cd: 0, active: false, label: 'VACUUM', vx: 0, vy: 0, px: 520, py: 320 },
    { type: 'pa',   x: 680, y: 120, w: 30, h: 30, color: '#c77dff', cd: 0, active: false, label: 'PA-SYS' },
    { type: 'sprinkler', x: 200, y: 160, w: 24, h: 24, color: '#7ad7ff', cd: 0, active: false, label: 'SPRK', auto: false },
    { type: 'door', x: 760, y: 400, w: 40, h: 10, color: '#ffd60a', cd: 0, active: false, label: 'DOOR', open: false },
  ];

  // Exit tile (bottom-right area)
  const exitZone = { x: 22 * TILE, y: 13 * TILE, w: TILE, h: TILE };

  // Distraction zones (water, noise) — {x,y,r,life,type}
  const distractions = [];

  // Guards
  const guards = [
    makeGuard(300, 260, [[300,260],[500,260],[500,420],[300,420]]),
    makeGuard(640, 200, [[640,200],[820,200],[820,360],[640,360]]),
    makeGuard(120, 420, [[120,420],[280,420],[280,520],[120,520]]),
  ];

  function makeGuard(x, y, patrol) {
    return {
      x, y, r: 12,
      patrol, patrolIdx: 0,
      speed: 0.8,
      angle: 0,
      viewRange: 160,
      viewAngle: Math.PI / 3, // 60 deg cone half
      state: 'patrol', // patrol | investigate | alert
      investigateTarget: null,
      alertTimer: 0,
    };
  }

  // ---------- Game state ----------
  let state = 'playing'; // playing | paused | won | lost
  let startTime = performance.now();
  let chaos = 0;
  let lastT = performance.now();

  // ---------- Input ----------
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });

  canvas.addEventListener('click', () => {
    if (state !== 'playing') return;
    // If in ghost mode, try to possess device under cursor
    if (!ghost.possessing) {
      const d = deviceAt(mouse.x, mouse.y);
      if (d && d.type !== 'sprinkler') { // sprinkler is auto-triggered
        if (ghost.energy >= 15) {
          ghost.possessing = d;
          ghost.energy -= 15;
          setStatus(`POSSESSED: ${d.label} · [E] Activate · [SPACE] Release`);
        } else {
          setStatus('⚠ NOT ENOUGH ENERGY');
        }
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') { resetLevel(); return; }
    if (state !== 'playing') return;
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (ghost.possessing) {
        // If riding vacuum, reset its position
        if (ghost.possessing.type === 'vac') {
          ghost.possessing.px = ghost.possessing.x;
          ghost.possessing.py = ghost.possessing.y;
          ghost.possessing.vx = 0; ghost.possessing.vy = 0;
        }
        ghost.possessing = null;
        setStatus('GHOST MODE · Click a device to possess');
      }
    }
    if (e.key === 'e' || e.key === 'E') {
      if (ghost.possessing) activateDevice(ghost.possessing);
    }
  });

  document.getElementById('pauseBtn').addEventListener('click', () => {
    if (state === 'playing') { state = 'paused'; showOverlay('PAUSED', 'Take a breath, ghost.', 'Resume', 'Main Menu'); }
    else if (state === 'paused') { state = 'playing'; hideOverlay(); }
  });
  document.getElementById('menuBtn').addEventListener('click', () => {
    finishRun(false);
    window.location.href = 'menu.html';
  });

  overlayPrimary.addEventListener('click', () => {
    if (state === 'paused') { state = 'playing'; hideOverlay(); }
    else if (state === 'won' || state === 'lost') { resetLevel(); hideOverlay(); }
  });
  overlaySecondary.addEventListener('click', () => {
    finishRun(state === 'won');
    window.location.href = 'menu.html';
  });

  // ---------- Helpers ----------
  function deviceAt(x, y) {
    for (const d of devices) {
      if (x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h) return d;
    }
    return null;
  }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function setStatus(t) { statusText.textContent = t; }
  function showOverlay(title, msg, p, s) {
    overlayTitle.textContent = title;
    overlayMsg.textContent = msg;
    overlayPrimary.textContent = p || 'Continue';
    overlaySecondary.textContent = s || 'Main Menu';
    overlay.classList.remove('hidden');
  }
  function hideOverlay() { overlay.classList.add('hidden'); }

  function isWall(x, y) {
    const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
    return level[r][c] === '1';
  }

  // ---------- Device activation ----------
  function activateDevice(d) {
    if (d.cd > 0) { setStatus(`⚠ ${d.label} COOLDOWN ${d.cd.toFixed(1)}s`); return; }
    if (ghost.energy < 10) { setStatus('⚠ NOT ENOUGH ENERGY'); return; }
    ghost.energy -= 10;
    chaos += 5;

    switch (d.type) {
      case 'coffee':
        // Triggers sprinkler after 1.5s
        d.active = true;
        setTimeout(() => {
          const sp = devices.find(x => x.type === 'sprinkler');
          if (sp && dist(d, sp) < 120) {
            triggerSprinkler(sp);
          }
          d.active = false;
          d.cd = 8;
        }, 1500);
        break;
      case 'fridge':
        // Noise distraction at fridge location
        distractions.push({ x: d.x + d.w/2, y: d.y + d.h/2, r: 120, life: 6, type: 'noise' });
        d.active = true;
        setTimeout(() => { d.active = false; d.cd = 10; }, 500);
        break;
      case 'vac':
        // Ride it — player controls it with mouse
        setStatus('RIDING VACUUM · Move mouse to drive · Stay out of sight!');
        break;
      case 'pa':
        // All guards investigate PA location
        distractions.push({ x: d.x + d.w/2, y: d.y + d.h/2, r: 400, life: 8, type: 'pa' });
        d.active = true;
        setTimeout(() => { d.active = false; d.cd = 15; }, 2000);
        break;
      case 'door':
        d.open = true;
        setTimeout(() => { d.open = false; d.cd = 12; }, 4000);
        break;
      case 'cam':
        // Reveal guards briefly (visual pulse)
        d.active = true;
        setTimeout(() => { d.active = false; d.cd = 6; }, 3000);
        break;
    }
  }

  function triggerSprinkler(sp) {
    sp.active = true;
    distractions.push({ x: sp.x + sp.w/2, y: sp.y + sp.h/2, r: 100, life: 7, type: 'water' });
    chaos += 15;
    setTimeout(() => { sp.active = false; }, 6000);
  }

  // ---------- Guard AI ----------
  function updateGuards(dt) {
    for (const g of guards) {
      // Check distractions
      let best = null, bestD = Infinity;
      for (const d of distractions) {
        const dd = Math.hypot(g.x - d.x, g.y - d.y);
        if (dd < d.r && dd < bestD) { best = d; bestD = dd; }
      }

      if (best) {
        g.state = 'investigate';
        g.investigateTarget = { x: best.x, y: best.y };
      } else if (g.state === 'investigate') {
        if (Math.hypot(g.x - g.investigateTarget.x, g.y - g.investigateTarget.y) < 10) {
          g.state = 'patrol';
          g.investigateTarget = null;
        }
      }

      // Movement
      let tx, ty;
      if (g.state === 'investigate') {
        tx = g.investigateTarget.x; ty = g.investigateTarget.y;
      } else {
        const p = g.patrol[g.patrolIdx];
        tx = p[0]; ty = p[1];
        if (Math.hypot(g.x - tx, g.y - ty) < 4) {
          g.patrolIdx = (g.patrolIdx + 1) % g.patrol.length;
        }
      }
      const dx = tx - g.x, dy = ty - g.y;
      const m = Math.hypot(dx, dy) || 1;
      const spd = g.state === 'investigate' ? g.speed * 1.6 : g.speed;
      g.x += (dx / m) * spd;
      g.y += (dy / m) * spd;
      g.angle = Math.atan2(dy, dx);

      // Detection: only if player is physical (riding vacuum)
      if (ghost.possessing && ghost.possessing.type === 'vac') {
        const vd = Math.hypot(g.x - ghost.possessing.x, g.y - ghost.possessing.y);
        if (vd < g.viewRange) {
          const aToP = Math.atan2(ghost.possessing.y - g.y, ghost.possessing.x - g.x);
          let diff = Math.abs(aToP - g.angle);
          if (diff > Math.PI) diff = 2 * Math.PI - diff;
          if (diff < g.viewAngle) {
            // Caught!
            state = 'lost';
            showOverlay('DETECTED', 'A guard spotted you on the vacuum. Run failed.', 'Retry', 'Main Menu');
          }
        }
      }
    }
  }

  // ---------- Update ----------
  function update(dt) {
    if (state !== 'playing') return;

    // Ghost follows mouse smoothly
    const dx = mouse.x - ghost.x, dy = mouse.y - ghost.y;
    ghost.x += dx * 0.25;
    ghost.y += dy * 0.25;

    // Energy regen when not possessing
    if (!ghost.possessing) {
      ghost.energy = Math.min(ghost.maxEnergy, ghost.energy + dt * 8);
    } else {
      ghost.energy = Math.min(ghost.maxEnergy, ghost.energy + dt * 2);
    }

    // If possessing vacuum, move it with mouse
    if (ghost.possessing && ghost.possessing.type === 'vac') {
      const v = ghost.possessing;
      const ddx = mouse.x - v.x, ddy = mouse.y - v.y;
      const m = Math.hypot(ddx, ddy) || 1;
      const sp = 2.2;
      const nx = v.x + (ddx / m) * Math.min(sp, m);
      const ny = v.y + (ddy / m) * Math.min(sp, m);
      if (!isWall(nx, v.y)) v.x = nx;
      if (!isWall(v.x, ny)) v.y = ny;
    }

    // Device cooldowns
    for (const d of devices) if (d.cd > 0) d.cd = Math.max(0, d.cd - dt);

    // Distractions
    for (let i = distractions.length - 1; i >= 0; i--) {
      distractions[i].life -= dt;
      if (distractions[i].life <= 0) distractions.splice(i, 1);
    }

    updateGuards(dt);

    // Check exit (only reachable if door is open, or via ghost — but win needs physical presence? Let's say ghost can escape through exit freely)
    if (ghost.x > exitZone.x && ghost.x < exitZone.x + exitZone.w &&
        ghost.y > exitZone.y && ghost.y < exitZone.y + exitZone.h) {
      // Must have caused some chaos to "escape with data"
      if (chaos >= 20) {
        state = 'won';
        const elapsed = ((performance.now() - startTime) / 1000).toFixed(1);
        showOverlay('EXFILTRATION COMPLETE', `Time: ${elapsed}s · Chaos: ${chaos}`, 'Play Again', 'Main Menu');
      } else {
        setStatus('⚠ Reach the exit with at least 20 CHAOS to exfiltrate data');
      }
    }

    // HUD
    energyBar.style.width = (ghost.energy / ghost.maxEnergy * 100) + '%';
    chaosVal.textContent = chaos;
    const sec = Math.floor((performance.now() - startTime) / 1000);
    timeVal.textContent = `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;
  }

  // ---------- Render ----------
  function draw() {
    // Background
    ctx.fillStyle = '#0a0f1c';
    ctx.fillRect(0, 0, W, H);

    // Tiles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = level[r][c];
        const x = c * TILE, y = r * TILE;
        if (t === '1') {
          ctx.fillStyle = '#1a2238';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = 'rgba(0,229,255,0.15)';
          ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
        } else if (t === '2') {
          // exit
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = '#fff';
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
          ctx.setLineDash([]);
          ctx.fillStyle = '#fff';
          ctx.font = '10px monospace';
          ctx.fillText('EXIT', x + 8, y + 24);
        } else {
          // floor grid
          ctx.strokeStyle = 'rgba(0,229,255,0.04)';
          ctx.strokeRect(x, y, TILE, TILE);
        }
      }
    }

    // Door (special — blocks path when closed)
    const door = devices.find(d => d.type === 'door');
    if (!door.open) {
      ctx.fillStyle = '#ffd60a';
      ctx.fillRect(door.x, door.y, door.w, door.h);
      ctx.fillStyle = '#000';
      ctx.font = '9px monospace';
      ctx.fillText('LOCKED', door.x + 2, door.y + 8);
    } else {
      ctx.fillStyle = 'rgba(255,214,10,0.3)';
      ctx.fillRect(door.x, door.y, door.w, door.h);
    }

    // Distractions
    for (const d of distractions) {
      const alpha = Math.min(1, d.life / 2) * 0.35;
      ctx.beginPath();
      ctx.fillStyle = d.type === 'water' ? `rgba(122,215,255,${alpha})`
                   : d.type === 'noise' ? `rgba(255,154,60,${alpha})`
                   : `rgba(199,125,255,${alpha})`;
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      // ripple
      ctx.strokeStyle = d.type === 'water' ? 'rgba(122,215,255,0.6)' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      const pulse = (performance.now() / 300) % 1;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Devices
    for (const d of devices) {
      if (d.type === 'door') continue; // drawn above
      ctx.save();
      ctx.fillStyle = d.color;
      ctx.shadowColor = d.color;
      ctx.shadowBlur = d.active ? 20 : 8;
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.restore();

      // Icon
      ctx.fillStyle = '#000';
      ctx.font = 'bold 10px monospace';
      const icon = { cam: '◉', coffee: '♨', fridge: '❄', vac: '⬤', pa: '♪', sprinkler: '≋' }[d.type] || '?';
      ctx.fillText(icon, d.x + d.w/2 - 4, d.y + d.h/2 + 4);

      // Cooldown overlay
      if (d.cd > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(d.x, d.y, d.w, d.h);
        ctx.fillStyle = '#fff';
        ctx.fillText(d.cd.toFixed(0), d.x + d.w/2 - 3, d.y + d.h/2 + 3);
      }

      // Hover highlight
      if (!ghost.possessing && deviceAt(mouse.x, mouse.y) === d && d.type !== 'sprinkler') {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(d.x - 2, d.y - 2, d.w + 4, d.h + 4);
      }
    }

    // Guards + vision cones
    for (const g of guards) {
      // Vision cone
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.arc(g.x, g.y, g.viewRange, g.angle - g.viewAngle, g.angle + g.viewAngle);
      ctx.closePath();
      const coneColor = g.state === 'investigate' ? 'rgba(255,77,109,0.18)' : 'rgba(255,77,109,0.10)';
      ctx.fillStyle = coneColor;
      ctx.fill();

      // Guard body
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fillStyle = g.state === 'investigate' ? '#ff4d6d' : '#c9d1d9';
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Direction indicator
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(g.x + Math.cos(g.angle) * g.r, g.y + Math.sin(g.angle) * g.r);
      ctx.strokeStyle = '#000';
      ctx.stroke();
    }

    // Vacuum (when ridden, draw it at its position with player on top)
    const vac = devices.find(d => d.type === 'vac');
    if (ghost.possessing === vac) {
      ctx.save();
      ctx.fillStyle = '#39ff88';
      ctx.shadowColor = '#39ff88';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(vac.x + vac.w/2, vac.y + vac.h/2, vac.w/2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ghost (only when not possessing vacuum)
    if (!(ghost.possessing && ghost.possessing.type === 'vac')) {
      ctx.save();
      ctx.globalAlpha = 0.55 + Math.sin(performance.now()/200) * 0.15;
      ctx.fillStyle = '#00e5ff';
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2);
      ctx.fill();
      // inner
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ghost.x, ghost.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Possession link line
    if (ghost.possessing && ghost.possessing.type !== 'vac') {
      ctx.strokeStyle = 'rgba(0,229,255,0.3)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(ghost.x, ghost.y);
      ctx.lineTo(ghost.possessing.x + ghost.possessing.w/2, ghost.possessing.y + ghost.possessing.h/2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // ---------- Loop ----------
  function loop(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000);
    lastT = t;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // ---------- Run tracking ----------
  function finishRun(won) {
    const s = Store.get('gitm_stats', { runs: 0, escapes: 0, bestChaos: 0 });
    s.runs += 1;
    if (won) s.escapes += 1;
    if (chaos > s.bestChaos) s.bestChaos = chaos;
    Store.set('gitm_stats', s);
  }

  function resetLevel() {
    ghost.x = 60; ghost.y = 60; ghost.energy = 100; ghost.possessing = null;
    chaos = 0;
    startTime = performance.now();
    distractions.length = 0;
    for (const d of devices) { d.cd = 0; d.active = false; }
    const vac = devices.find(d => d.type === 'vac');
    vac.x = vac.px; vac.y = vac.py;
    const door = devices.find(d => d.type === 'door');
    door.open = false;
    guards[0].x = 300; guards[0].y = 260; guards[0].state = 'patrol'; guards[0].patrolIdx = 0;
    guards[1].x = 640; guards[1].y = 200; guards[1].state = 'patrol'; guards[1].patrolIdx = 0;
    guards[2].x = 120; guards[2].y = 420; guards[2].state = 'patrol'; guards[2].patrolIdx = 0;
    state = 'playing';
    setStatus('GHOST MODE · Click a device to possess');
    // Count run start
    const s = Store.get('gitm_stats', { runs: 0, escapes: 0, bestChaos: 0 });
    s.runs += 1;
    Store.set('gitm_stats', s);
  }

  // Init
  resetLevel();
  // Don't double-count the first run — undo the extra increment
  const s0 = Store.get('gitm_stats', { runs: 0, escapes: 0, bestChaos: 0 });
  s0.runs = Math.max(0, s0.runs - 1);
  Store.set('gitm_stats', s0);

  requestAnimationFrame(loop);
})();