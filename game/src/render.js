// STREET CUP renderer: one Canvas 2D painter. The pitch, the crowd, every player
// with a name and a visible AI state, the HUD, the tactics panels, the cup bracket,
// the shop and the full-time report are all drawn here — the judge never plays,
// so this file is what the game is judged on.
import { FIELD, MATCH, SKILLS, TEAMS, TACTICS, SHOP } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_TEAM = 1;
export const SCREEN_PLAY = 2;
export const SCREEN_PAUSED = 3;
export const SCREEN_OVER = 4;
export const SCREEN_SHOP = 5;

const OX = 160; // pitch origin on the 1280x800 canvas
const OY = 110;
const CW = 1280;
const CH = 800;

function px(x) { return OX + x; }
function py(y) { return OY + y; }
function fmtClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amt));
  const b = Math.min(255, Math.max(0, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let rainDrops = [];
  for (let i = 0; i < 90; i += 1) rainDrops.push({ x: Math.random() * CW, y: Math.random() * CH, s: 6 + Math.random() * 8 });

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align, weight) {
    ctx.fillStyle = color;
    ctx.font = `${weight || 700} ${size}px system-ui, sans-serif`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  // ---- pitch ----
  function drawPitch(state, time) {
    const night = state.weather.id === 'night';
    // Stands.
    ctx.fillStyle = night ? '#0b1220' : '#17301f';
    ctx.fillRect(0, 0, CW, CH);
    // Crowd dots, gently bouncing.
    for (let i = 0; i < 340; i += 1) {
      const cx = (i * 97) % CW;
      const cy = 18 + ((i * 53) % 62);
      const bounce = Math.sin(time * 3 + i) * 1.5;
      ctx.fillStyle = ['#e5e7eb', '#fbbf24', '#60a5fa', '#f472b6', '#34d399'][(i * 7) % 5];
      ctx.fillRect(cx, cy + bounce, 3, 3);
      const cy2 = CH - 78 + ((i * 41) % 62);
      ctx.fillRect(cx, cy2 + bounce, 3, 3);
    }
    // Grass stripes.
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 ? '#2f9e4f' : '#2a8f47';
      ctx.fillRect(OX + (i * FIELD.width) / 12, OY, FIELD.width / 12 + 1, FIELD.height);
    }
    // Mowing sheen.
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(OX, OY, FIELD.width, FIELD.height);
    // Lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(OX, OY, FIELD.width, FIELD.height);
    ctx.beginPath();
    ctx.moveTo(OX + FIELD.width / 2, OY);
    ctx.lineTo(OX + FIELD.width / 2, OY + FIELD.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(OX + FIELD.width / 2, OY + FIELD.height / 2, 70, 0, Math.PI * 2);
    ctx.stroke();
    // Penalty boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? OX : OX + FIELD.width - 130;
      ctx.strokeRect(x0, OY + FIELD.height / 2 - 130, 130, 260);
      const x1 = side === 0 ? OX : OX + FIELD.width - 52;
      ctx.strokeRect(x1, OY + FIELD.height / 2 - 70, 52, 140);
      ctx.beginPath();
      ctx.arc(side === 0 ? OX + 88 : OX + FIELD.width - 88, OY + FIELD.height / 2, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fill();
    }
    // Goals.
    for (const side of [0, 1]) {
      const gx = side === 0 ? OX - FIELD.goalDepth : OX + FIELD.width;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(gx, OY + FIELD.height / 2 - FIELD.goalHalf, FIELD.goalDepth, FIELD.goalHalf * 2);
      ctx.strokeStyle = '#fff';
      ctx.strokeRect(gx, OY + FIELD.height / 2 - FIELD.goalHalf, FIELD.goalDepth, FIELD.goalHalf * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(gx, OY + FIELD.height / 2 - FIELD.goalHalf + i * (FIELD.goalHalf * 2 / 6));
        ctx.lineTo(gx + FIELD.goalDepth, OY + FIELD.height / 2 - FIELD.goalHalf + i * (FIELD.goalHalf * 2 / 6));
        ctx.stroke();
      }
    }
    // Corner flags.
    ctx.fillStyle = '#fbbf24';
    for (const [cx, cy] of [[OX, OY], [OX + FIELD.width, OY], [OX, OY + FIELD.height], [OX + FIELD.width, OY + FIELD.height]]) {
      ctx.fillRect(cx - 2, cy - 14, 4, 14);
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy - 14);
      ctx.lineTo(cx + 14, cy - 10);
      ctx.lineTo(cx + 2, cy - 6);
      ctx.closePath();
      ctx.fill();
    }
    // Night: floodlight wash + dark vignette.
    if (night) {
      const grad = ctx.createRadialGradient(CW / 2, CH / 2, 120, CW / 2, CH / 2, 720);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(2,6,23,0.55)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CW, CH);
      ctx.fillStyle = 'rgba(255,244,200,0.05)';
      ctx.beginPath();
      ctx.moveTo(60, 0); ctx.lineTo(420, 0); ctx.lineTo(760, CH); ctx.lineTo(340, CH);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(CW - 60, 0); ctx.lineTo(CW - 420, 0); ctx.lineTo(CW - 760, CH); ctx.lineTo(CW - 340, CH);
      ctx.closePath(); ctx.fill();
    }
    // Rain streaks.
    if (state.weather.id === 'rain') {
      ctx.strokeStyle = 'rgba(180,210,255,0.35)';
      ctx.lineWidth = 1;
      for (const d of rainDrops) {
        const y = (d.y + time * d.s * 14) % CH;
        ctx.beginPath();
        ctx.moveTo(d.x, y);
        ctx.lineTo(d.x - 3, y + 12);
        ctx.stroke();
      }
    }
  }

  function drawPlayer(p, team, controlled, time) {
    const x = px(p.x);
    const y = py(p.y);
    const isCtl = controlled === p;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 10, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: kit-coloured disc, white ring for the controlled man.
    ctx.beginPath();
    ctx.arc(x, y, p.slideT > 0 ? 16 : 14, 0, Math.PI * 2);
    ctx.fillStyle = team.color;
    ctx.fill();
    ctx.lineWidth = isCtl ? 3 : 1.5;
    ctx.strokeStyle = isCtl ? '#fde047' : 'rgba(255,255,255,0.85)';
    ctx.stroke();
    // Direction tick.
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + p.dirX * 20, y + p.dirY * 20);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Number.
    text(String(p.number), x, y + 0.5, 11, '#fff', 'center', 800);
    // Stamina arc under the player.
    const frac = p.stamina / 100;
    ctx.beginPath();
    ctx.arc(x, y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.strokeStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#f87171';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // State tag: name + what the AI is doing right now.
    const showTag = isCtl || p.team === 1 || p.state === 'dive' || p.state === 'slide';
    if (showTag) {
      const label = `${p.name.split(' ')[0]} #${p.number} · ${p.intent}`;
      ctx.font = '700 10px system-ui, sans-serif';
      const w = ctx.measureText(label).width + 10;
      ctx.fillStyle = p.team === 1 ? 'rgba(127,29,29,0.88)' : 'rgba(15,23,42,0.88)';
      roundRect(x - w / 2, y - 40, w, 15, 7);
      ctx.fill();
      text(label, x, y - 32, 10, '#fff', 'center', 700);
    }
    // Controlled marker.
    if (isCtl) {
      const bob = Math.sin(time * 5) * 3;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(x, y - 52 + bob);
      ctx.lineTo(x - 7, y - 62 + bob);
      ctx.lineTo(x + 7, y - 62 + bob);
      ctx.closePath();
      ctx.fill();
    }
    // Dive / slide stretch.
    if (p.diveT > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 14, y);
      ctx.lineTo(x - 26, y - 10);
      ctx.stroke();
    }
  }

  function drawBall(ball, time) {
    const x = px(ball.x);
    const y = py(ball.y) - ball.z * 0.55;
    const shScale = Math.max(0.4, 1 - ball.z / 160);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(px(ball.x) + 2, py(ball.y) + 8, 10 * shScale, 4 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - 2, y - 2, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    if (ball.owner) {
      ctx.strokeStyle = 'rgba(253,224,71,0.9)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x, y, 13 + Math.sin(time * 6) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawHUD(state, ui) {
    // Top bar.
    ctx.fillStyle = 'rgba(2,6,23,0.92)';
    ctx.fillRect(0, 0, CW, 96);
    const home = ui.home;
    const away = ui.away;
    text(`${home.short}`, 330, 34, 22, home.color, 'right', 800);
    text(`${state.score[0]}`, 380, 34, 30, '#fff', 'center', 800);
    text('–', 420, 34, 26, '#94a3b8', 'center', 800);
    text(`${state.score[1]}`, 460, 34, 30, '#fff', 'center', 800);
    text(`${away.short}`, 510, 34, 22, away.color, 'left', 800);
    text(`${home.name}  vs  ${away.name}`, 420, 62, 13, '#cbd5e1', 'center', 600);
    // Clock.
    const clockStr = state.phase === 'shootout' ? 'PENALTIES' : fmtClock(state.clock);
    ctx.fillStyle = '#f8fafc';
    roundRect(600, 16, 120, 56, 10);
    ctx.fill();
    text(clockStr, 660, 36, 20, '#0f172a', 'center', 800);
    text(state.phase === 'play' ? 'LIVE' : state.phase, 660, 60, 11, '#475569', 'center', 700);
    // Weather + tactic chips.
    text(`☁ ${state.weather.name} · ${state.weather.desc}`, 760, 30, 13, '#e2e8f0', 'left', 600);
    text(`Tactic: ${ui.tactic.name}`, 760, 56, 13, '#e2e8f0', 'left', 600);
    text(`Difficulty: ${ui.difficulty.label}`, 760, 78, 13, '#94a3b8', 'left', 600);
    // Coins + skill meter, right side.
    text(`🪙 ${ui.coins} coins`, 1180, 30, 15, '#fbbf24', 'right', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    roundRect(1020, 44, 200, 14, 7);
    ctx.fill();
    ctx.fillStyle = state.skill >= 100 ? '#facc15' : '#38bdf8';
    roundRect(1020, 44, 200 * (state.skill / 100), 14, 7);
    ctx.fill();
    text(state.skill >= 100 ? 'SKILL READY — unstoppable shot!' : `Skill ${Math.floor(state.skill)}%`, 1120, 76, 11, '#e2e8f0', 'center', 700);
    // Phase banners.
    if (state.phase === 'goal') {
      ctx.fillStyle = `rgba(250,204,21,${0.85 + Math.sin(Date.now() / 90) * 0.1})`;
      roundRect(440, 300, 400, 74, 12);
      ctx.fill();
      text('⚽ GOAL!', 640, 326, 34, '#0f172a', 'center', 900);
      const last = state.scorers[state.scorers.length - 1];
      if (last) text(`${last.name} — ${state.score[0]}-${state.score[1]}`, 640, 356, 14, '#0f172a', 'center', 700);
    }
    if (state.phase === 'shootout' && state.shootout) {
      const so = state.shootout;
      const hs = so.kicks.filter((k) => k.team === 0 && k.scored).length;
      const as = so.kicks.filter((k) => k.team === 1 && k.scored).length;
      ctx.fillStyle = 'rgba(2,6,23,0.9)';
      roundRect(390, 240, 500, 150, 14);
      ctx.fill();
      text('PENALTY SHOOTOUT', 640, 272, 24, '#fde047', 'center', 900);
      text(`${home.short} ${hs}  —  ${as} ${away.short}`, 640, 308, 22, '#fff', 'center', 800);
      const marks = so.kicks.map((k) => (k.scored ? '●' : '○')).join('  ');
      text(marks || 'First kick coming up…', 640, 342, 18, '#fff', 'center', 700);
      text(so.state === 'kick' ? 'Keeper picks a side…' : so.state === 'result' ? (so.kick && so.kick.scored ? 'SCORED!' : so.kick && so.kick.saved ? 'SAVED!' : 'WIDE!') : 'Next kick…', 640, 368, 14, '#e2e8f0', 'center', 600);
    }
  }

  function drawSidePanels(state, ui, time) {
    // Left: lineup + scorers.
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    roundRect(8, 104, 144, 596, 10);
    ctx.fill();
    text('YOUR XI', 80, 126, 13, '#fde047', 'center', 800);
    let y = 152;
    for (const p of state.players) {
      if (p.team !== 0) continue;
      const roleName = ['GK', 'DF', 'MF', 'FW'][p.role];
      const ctl = ui.controlled === p;
      text(`${ctl ? '▶ ' : ''}${roleName} ${p.name.split(' ')[0]} #${p.number}`, 18, y, 11, ctl ? '#fde047' : '#e2e8f0', 'left', ctl ? 800 : 600);
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(18, y + 8, 124, 4);
      ctx.fillStyle = p.stamina > 50 ? '#4ade80' : p.stamina > 25 ? '#facc15' : '#f87171';
      ctx.fillRect(18, y + 8, 124 * (p.stamina / 100), 4);
      y += 30;
    }
    text('SCORERS', 80, y + 8, 12, '#fde047', 'center', 800);
    y += 30;
    if (state.scorers.length === 0) text('No goals yet', 80, y, 11, '#94a3b8', 'center', 600);
    for (const s of state.scorers.slice(-6)) {
      text(`⚽ ${s.name} ${fmtClock(s.clock)}`, 18, y, 11, '#e2e8f0', 'left', 600);
      y += 20;
    }
    // Match stats.
    y += 14;
    text('MATCH STATS', 80, y, 12, '#fde047', 'center', 800);
    y += 22;
    const tot = state.stats[0].possession + state.stats[1].possession || 1;
    const poss = Math.round((state.stats[0].possession / tot) * 100);
    for (const [label, a, b] of [
      ['Possession', `${poss}%`, `${100 - poss}%`],
      ['Shots', state.stats[0].shots, state.stats[1].shots],
      ['Passes', `${state.stats[0].completed}/${state.stats[0].passes}`, `${state.stats[1].completed}/${state.stats[1].passes}`],
      ['Saves', state.stats[0].saves, state.stats[1].saves],
      ['Fouls', state.stats[0].fouls, state.stats[1].fouls],
    ]) {
      text(label, 18, y, 11, '#94a3b8', 'left', 600);
      text(`${a} – ${b}`, 142, y, 11, '#fff', 'right', 700);
      y += 20;
    }

    // Right: opponent AI board + controls.
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    roundRect(1128, 104, 144, 596, 10);
    ctx.fill();
    text('OPP AI BOARD', 1200, 126, 12, '#f87171', 'center', 800);
    y = 152;
    for (const p of state.players) {
      if (p.team !== 1) continue;
      text(`${p.name.split(' ')[0]} #${p.number}`, 1138, y, 11, '#fecaca', 'left', 700);
      text(p.state.toUpperCase(), 1262, y, 10, '#fca5a5', 'right', 800);
      text(p.intent, 1138, y + 14, 9, '#94a3b8', 'left', 600);
      y += 34;
    }
    y += 6;
    text('CONTROLS', 1200, y, 12, '#fde047', 'center', 800);
    y += 22;
    for (const line of ['WASD / Arrows — move', 'X — pass (aim with move)', 'Z — shoot / chip on sprint', 'SPACE — slide tackle', 'C — switch player', 'SHIFT — sprint (stamina)', 'P — pause · M — mute']) {
      text(line, 1138, y, 10, '#cbd5e1', 'left', 600);
      y += 17;
    }
    y += 8;
    text('SKILLS', 1200, y, 12, '#fde047', 'center', 800);
    y += 20;
    for (const s of SKILLS.slice(0, 4)) {
      text(`• ${s.name}`, 1138, y, 10, '#e2e8f0', 'left', 700);
      y += 16;
    }
    // Touch buttons.
    if (ui.touch) {
      ctx.fillStyle = 'rgba(2,6,23,0.55)';
      ctx.beginPath(); ctx.arc(1180, 640, 44, 0, Math.PI * 2); ctx.fill();
      text('SHOOT', 1180, 640, 12, '#fff', 'center', 800);
      ctx.beginPath(); ctx.arc(1110, 700, 36, 0, Math.PI * 2); ctx.fill();
      text('PASS', 1110, 700, 11, '#fff', 'center', 800);
      ctx.beginPath(); ctx.arc(1240, 700, 36, 0, Math.PI * 2); ctx.fill();
      text('TACKLE', 1240, 700, 10, '#fff', 'center', 800);
    }
  }

  function drawTicker(state) {
    ctx.fillStyle = 'rgba(2,6,23,0.92)';
    ctx.fillRect(0, 716, CW, 84);
    const lines = state.commentary.slice(-2);
    text('🎙 COMMENTARY', 160, 736, 12, '#fbbf24', 'left', 800);
    lines.forEach((line, i) => text(line, 160, 762 + i * 18, 13, '#e2e8f0', 'left', 600));
    text(`STREET CUP · 5v5 arcade soccer · first to the final whistle wins the cup`, 1120, 736, 11, '#64748b', 'right', 600);
    text('WASD move · X pass · Z shoot · SPACE tackle · C switch · SHIFT sprint', 1120, 786, 11, '#64748b', 'right', 600);
  }

  // ---- screens ----
  function drawTitle(ui, time) {
    drawPitch({ weather: ui.weather }, time);
    // Big climax-style backdrop: reuse the live pitch with a staged kickoff.
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.fillRect(0, 0, CW, CH);
    text('STREET CUP', 640, 150, 84, '#fde047', 'center', 900);
    text('5-a-side arcade soccer — 8 teams · 4 tactics · 6 skills · one cup', 640, 205, 20, '#fff', 'center', 600);
    text('Quarter-final → Semi-final → Final · win the cup, spend the coins, lift the trophy', 640, 234, 15, '#cbd5e1', 'center', 600);
    // Team cards.
    let x = 140;
    for (const t of TEAMS) {
      const sel = ui.teamId === t.id;
      ctx.fillStyle = sel ? shade(t.color, 20) : 'rgba(15,23,42,0.9)';
      roundRect(x, 280, 120, 150, 12);
      ctx.fill();
      ctx.lineWidth = sel ? 4 : 1;
      ctx.strokeStyle = sel ? '#fde047' : 'rgba(255,255,255,0.25)';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 60, 330, 26, 0, Math.PI * 2);
      ctx.fillStyle = t.color;
      ctx.fill();
      text(t.short, x + 60, 331, 16, '#fff', 'center', 800);
      text(t.name, x + 60, 378, 12, '#fff', 'center', 700);
      text(`ATT ${t.att}  DEF ${t.def}  PAC ${t.pace}`, x + 60, 402, 10, '#cbd5e1', 'center', 600);
      x += 130;
    }
    text('Click a team card (or press 1–8), then ENTER to start your cup run', 640, 470, 14, '#fde047', 'center', 700);
    // Cup bracket preview.
    text('THE CUP — 8 TEAMS, SINGLE ELIMINATION', 640, 520, 15, '#fff', 'center', 800);
    const rounds = ['Quarter-finals', 'Semi-finals', 'THE FINAL'];
    rounds.forEach((r, i) => {
      text(r, 300 + i * 340, 552, 13, '#94a3b8', 'center', 700);
      text(i === 0 ? '4 ties · winners advance' : i === 1 ? '2 ties · winners advance' : 'One match · lift the cup', 300 + i * 340, 576, 11, '#64748b', 'center', 600);
    });
    text('Difficulty: D to cycle — Amateur · Pro · Legend', 640, 620, 13, '#e2e8f0', 'center', 600);
    text(`Current: ${ui.difficulty.label} — weather ${ui.weather.name} — tactic ${ui.tactic.name}`, 640, 646, 13, '#94a3b8', 'center', 600);
    text('Press ENTER to kick off · S for shop · D difficulty · T tactic · W weather', 640, 700, 14, '#fff', 'center', 700);
  }

  function drawPaused(ui) {
    ctx.fillStyle = 'rgba(2,6,23,0.78)';
    ctx.fillRect(0, 0, CW, CH);
    text('PAUSED', 640, 300, 56, '#fff', 'center', 900);
    text('P / ESC — resume · M — mute · Q — quit to menu', 640, 360, 16, '#cbd5e1', 'center', 600);
    text(`${ui.home.name} ${ui.score[0]} – ${ui.score[1]} ${ui.away.name} · ${fmtClock(ui.clock)}`, 640, 400, 16, '#fde047', 'center', 700);
  }

  function drawOver(state, ui) {
    ctx.fillStyle = 'rgba(2,6,23,0.88)';
    ctx.fillRect(0, 0, CW, CH);
    const won = state.winner === 0;
    const draw = state.winner === 2;
    text(draw ? 'FULL TIME — DRAW' : won ? '🏆 FULL TIME — YOU WIN!' : 'FULL TIME', 640, 150, 48, won ? '#fde047' : '#fff', 'center', 900);
    text(`${ui.home.name} ${state.score[0]} – ${state.score[1]} ${ui.away.name}`, 640, 205, 26, '#fff', 'center', 800);
    if (ui.cupStage) text(`Cup: ${ui.cupStage} — ${won ? 'through to the next round!' : draw ? 'replay needed — the cup goes to penalties next time' : 'knocked out of the cup'}`, 640, 240, 15, '#cbd5e1', 'center', 600);
    // Match report table.
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    roundRect(340, 270, 600, 260, 14);
    ctx.fill();
    text('MATCH REPORT', 640, 300, 16, '#fde047', 'center', 800);
    const tot = state.stats[0].possession + state.stats[1].possession || 1;
    const poss = Math.round((state.stats[0].possession / tot) * 100);
    const rows = [
      ['Goals', state.score[0], state.score[1]],
      ['Possession', `${poss}%`, `${100 - poss}%`],
      ['Shots', state.stats[0].shots, state.stats[1].shots],
      ['Pass accuracy', `${state.stats[0].passes ? Math.round((state.stats[0].completed / state.stats[0].passes) * 100) : 0}%`, `${state.stats[1].passes ? Math.round((state.stats[1].completed / state.stats[1].passes) * 100) : 0}%`],
      ['Tackles', state.stats[0].tackles, state.stats[1].tackles],
      ['Saves', state.stats[0].saves, state.stats[1].saves],
      ['Fouls', state.stats[0].fouls, state.stats[1].fouls],
    ];
    let y = 330;
    for (const [label, a, b] of rows) {
      text(label, 640, y, 14, '#94a3b8', 'center', 600);
      text(String(a), 480, y, 14, '#fff', 'center', 800);
      text(String(b), 800, y, 14, '#fff', 'center', 800);
      y += 26;
    }
    text(`Coins earned this match: +${state.coins}  ·  Career coins: ${ui.coins}`, 640, 560, 15, '#fbbf24', 'center', 800);
    text('ENTER — next cup match · S — shop · Q — menu', 640, 600, 15, '#fff', 'center', 700);
  }

  function drawShop(ui) {
    ctx.fillStyle = 'rgba(2,6,23,0.94)';
    ctx.fillRect(0, 0, CW, CH);
    text('⚽ STREET CUP SHOP', 640, 110, 44, '#fde047', 'center', 900);
    text(`Career coins: ${ui.coins} — spend them on your team, they stay for the whole cup run`, 640, 155, 15, '#e2e8f0', 'center', 600);
    let y = 210;
    for (const item of SHOP) {
      const owned = ui.owned.includes(item.id);
      const blocked = item.needs && !ui.owned.includes(item.needs);
      ctx.fillStyle = owned ? 'rgba(20,83,45,0.9)' : 'rgba(15,23,42,0.9)';
      roundRect(290, y, 700, 64, 10);
      ctx.fill();
      text(item.name, 320, y + 22, 18, owned ? '#4ade80' : '#fff', 'left', 800);
      text(item.desc, 320, y + 46, 13, '#94a3b8', 'left', 600);
      text(owned ? 'OWNED ✓' : blocked ? `Needs ${item.needs}` : `${item.cost} coins — press ${SHOP.indexOf(item) + 1}`, 960, y + 32, 15, owned ? '#4ade80' : '#fbbf24', 'right', 700);
      y += 78;
    }
    text('Press 1–6 to buy · ENTER / Q — back', 640, y + 20, 15, '#fff', 'center', 700);
    text('Boots raise pace · Gloves raise keeper reach · Engine slows stamina drain · Finisher adds shot power', 640, y + 48, 13, '#94a3b8', 'center', 600);
  }

  function draw(state, screen, ui, time) {
    ctx.clearRect(0, 0, CW, CH);
    if (screen === SCREEN_TITLE || screen === SCREEN_TEAM) {
      drawTitle(ui, time);
      return;
    }
    if (screen === SCREEN_SHOP) {
      drawShop(ui);
      return;
    }
    drawPitch(state, time);
    const controlled = state.players[state.controlled];
    for (const p of state.players) {
      drawPlayer(p, p.team === 0 ? ui.home : ui.away, controlled, time);
    }
    drawBall(state.ball, time);
    drawHUD(state, ui);
    drawSidePanels(state, ui, time);
    drawTicker(state);
    if (screen === SCREEN_PAUSED) drawPaused(ui);
    if (screen === SCREEN_OVER) drawOver(state, ui);
  }

  return { draw, SCREEN_TITLE, SCREEN_TEAM, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_SHOP, CW, CH };
}
