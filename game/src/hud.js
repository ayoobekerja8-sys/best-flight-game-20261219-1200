// HUD: altitude / speed / heading readouts, compass tape, mission status,
// guidance arrow, and the lit cockpit instrument strip along the bottom.
import { CFG } from './config.js';

export function createHud() {
  const el = (id) => document.getElementById(id);
  const altEl = el('hud-alt'), spdEl = el('hud-spd'), hdgEl = el('hud-hdg');
  const ringEl = el('hud-ring'), timeEl = el('hud-time'), scoreEl = el('hud-score');
  const msgEl = el('hud-msg'), stallEl = el('hud-stall'), guideEl = el('hud-guide');
  const tape = el('compass-tape');
  const cockpit = el('cockpit');
  const g = cockpit.getContext('2d');

  function fmtTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function update(state, game) {
    const altFt = Math.max(0, Math.round(state.pos.y * 3.281));
    const spdKt = Math.round(state.speed * 1.944);
    const hdg = Math.round(state.headingDeg) % 360;
    altEl.textContent = `ALT ${altFt.toLocaleString('en-US')} ft`;
    spdEl.textContent = `SPD ${spdKt} kt`;
    hdgEl.textContent = `HDG ${String(hdg).padStart(3, '0')}°`;
    ringEl.textContent = game.ringIndex < 8 ? `RING ${game.ringIndex}/8` : 'LAND ▸ RUNWAY';
    timeEl.textContent = fmtTime(CFG.timeLimit - game.elapsed);
    scoreEl.textContent = `SCORE ${game.score}`;
    stallEl.style.opacity = state.stalled && game.mode === 'fly' ? '1' : '0';

    // compass tape: 4 px per degree, centred on heading
    const pxPerDeg = 4;
    tape.style.transform = `translateX(${(-state.headingDeg * pxPerDeg).toFixed(1)}px)`;

    // guidance arrow: rotate toward target bearing relative to heading
    const t = game.target;
    const dx = t.x - state.pos.x, dz = t.z - state.pos.z;
    const bearing = ((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) % 360;
    let rel = bearing - state.headingDeg;
    rel = ((rel + 540) % 360) - 180;
    const dist = Math.round(Math.sqrt(dx * dx + dz * dz));
    guideEl.style.transform = `rotate(${rel.toFixed(1)}deg)`;
    el('hud-guide-label').textContent = `${t.label} · ${dist} m`;
    el('hud-guide-wrap').style.opacity = game.mode === 'fly' ? '1' : '0';

    drawCockpit(state, game);
  }

  function setMessage(text, sticky = false) {
    msgEl.textContent = text;
    msgEl.style.opacity = text ? '1' : '0';
    if (!sticky && text) {
      clearTimeout(setMessage._t);
      setMessage._t = setTimeout(() => { msgEl.style.opacity = '0'; }, 2600);
    }
  }

  function gauge(cx, cy, r, draw) {
    g.save();
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = '#141a26'; g.fill();
    g.lineWidth = 2.5; g.strokeStyle = '#c9a86a'; g.stroke();
    g.clip();
    draw();
    g.restore();
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
    g.lineWidth = 1; g.strokeStyle = 'rgba(255,217,138,0.5)'; g.stroke();
  }

  function needle(cx, cy, r, angle, color = '#ffd98a') {
    g.save();
    g.translate(cx, cy); g.rotate(angle);
    g.beginPath(); g.moveTo(-4, 0); g.lineTo(r - 6, 0);
    g.lineWidth = 3; g.strokeStyle = color; g.stroke();
    g.restore();
    g.beginPath(); g.arc(cx, cy, 3.5, 0, Math.PI * 2);
    g.fillStyle = '#ffd98a'; g.fill();
  }

  function drawCockpit(state, game) {
    const W = cockpit.width, H = cockpit.height;
    g.clearRect(0, 0, W, H);
    // panel
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#232b3a'); grad.addColorStop(1, '#10141e');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,201,102,0.85)';
    g.fillRect(0, 0, W, 2);

    const cy = H / 2 + 4, r = H / 2 - 14;
    const xs = [W * 0.16, W * 0.38, W * 0.60, W * 0.82];
    g.font = 'bold 11px system-ui, sans-serif';
    g.textAlign = 'center';

    // artificial horizon
    gauge(xs[0], cy, r, () => {
      g.save();
      g.translate(xs[0], cy);
      g.rotate(-state.roll);
      const pitchPx = state.pitch * r * 1.1;
      g.fillStyle = '#3f6ea8'; g.fillRect(-r, -r + pitchPx, r * 2, r);
      g.fillStyle = '#8a5a33'; g.fillRect(-r, pitchPx, r * 2, r);
      g.fillStyle = '#ffd98a'; g.fillRect(-r, pitchPx - 1, r * 2, 2);
      g.restore();
      g.strokeStyle = '#ffd98a'; g.lineWidth = 3;
      g.beginPath();
      g.moveTo(xs[0] - 18, cy); g.lineTo(xs[0] - 5, cy);
      g.moveTo(xs[0] + 5, cy); g.lineTo(xs[0] + 18, cy);
      g.stroke();
    });
    g.fillStyle = '#ffe9b8'; g.fillText('HORIZON', xs[0], H - 5);

    // altimeter
    gauge(xs[1], cy, r, () => {
      g.fillStyle = '#ffe9b8'; g.font = '10px system-ui, sans-serif';
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        g.fillText(String(i), xs[1] + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12) + 3);
      }
      const altFt = Math.max(0, state.pos.y * 3.281);
      needle(xs[1], cy, r, ((altFt % 1000) / 1000) * Math.PI * 2 - Math.PI / 2);
    });
    g.fillStyle = '#ffe9b8'; g.font = 'bold 11px system-ui, sans-serif';
    g.fillText('ALTIMETER', xs[1], H - 5);

    // airspeed
    gauge(xs[2], cy, r, () => {
      g.strokeStyle = '#3fae6a'; g.lineWidth = 4;
      g.beginPath(); g.arc(xs[2], cy, r - 7, Math.PI * 0.75, Math.PI * 1.9); g.stroke();
      g.strokeStyle = '#e2703a';
      g.beginPath(); g.arc(xs[2], cy, r - 7, Math.PI * 0.75, Math.PI * 0.95); g.stroke();
      const kt = state.speed * 1.944;
      const a = Math.PI * 0.75 + Math.min(1, kt / 175) * Math.PI * 1.5;
      needle(xs[2], cy, r, a);
      g.fillStyle = '#ffe9b8'; g.font = 'bold 13px system-ui, sans-serif';
      g.fillText(String(Math.round(kt)), xs[2], cy + r - 12);
    });
    g.fillStyle = '#ffe9b8'; g.font = 'bold 11px system-ui, sans-serif';
    g.fillText('AIRSPEED kt', xs[2], H - 5);

    // compass rose
    gauge(xs[3], cy, r, () => {
      g.save();
      g.translate(xs[3], cy);
      g.rotate(-state.heading);
      g.fillStyle = '#ffe9b8'; g.font = 'bold 12px system-ui, sans-serif';
      const pts = [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['W', -Math.PI / 2]];
      for (const [label, a] of pts) {
        g.fillText(label, Math.sin(a) * (r - 13), -Math.cos(a) * (r - 13) + 4);
      }
      g.strokeStyle = 'rgba(255,233,184,0.6)'; g.lineWidth = 1.5;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.sin(a) * (r - 6), -Math.cos(a) * (r - 6));
        g.lineTo(Math.sin(a) * (r - 2), -Math.cos(a) * (r - 2));
        g.stroke();
      }
      g.restore();
      g.fillStyle = '#ffc233';
      g.beginPath();
      g.moveTo(xs[3], cy - r + 2); g.lineTo(xs[3] - 5, cy - r + 11); g.lineTo(xs[3] + 5, cy - r + 11);
      g.closePath(); g.fill();
    });
    g.fillStyle = '#ffe9b8'; g.font = 'bold 11px system-ui, sans-serif';
    g.fillText('COMPASS', xs[3], H - 5);

    // throttle bar on the left edge
    const thH = H - 26;
    g.fillStyle = '#0c0f16';
    g.fillRect(10, 12, 12, thH);
    g.fillStyle = state.stalled ? '#e2503a' : '#ffc233';
    const filled = thH * state.throttle;
    g.fillRect(10, 12 + thH - filled, 12, filled);
    g.strokeStyle = '#c9a86a'; g.lineWidth = 1.5;
    g.strokeRect(10, 12, 12, thH);
    g.fillStyle = '#ffe9b8'; g.font = 'bold 9px system-ui, sans-serif';
    g.fillText('THR', 16, H - 5);
  }

  return { update, setMessage, fmtTime };
}
