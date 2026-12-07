// Boot and the one loop: title (team pick) → cup match → report → shop → next
// round. Input is read every frame, the world advances in fixed 1/60 s steps, and
// the renderer paints what is there. Career coins and shop ownership persist in
// localStorage; the cup is single elimination across quarter-final, semi-final
// and final.
//
// ?seed=N fixes the match randomness. ?shot=climax|play|tactics|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CAREER_KEY, DIFFICULTY, MATCH, SHOP, STEP, TACTICS, TEAMS, WEATHERS } from './config.js';
import { createRandom, pick, shuffle } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_SAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SWITCH, ACTION_TACKLE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const CUP_STAGES = ['Quarter-final', 'Semi-final', 'THE FINAL'];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function loadCareer() {
  try {
    const raw = window.localStorage.getItem(CAREER_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fresh career */ }
  return { coins: 0, owned: [], best: '—', cups: 0 };
}
function saveCareer(career) {
  try { window.localStorage.setItem(CAREER_KEY, JSON.stringify(career)); } catch { /* ignore */ }
}
function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}

const career = loadCareer();
const random = createRandom(seed);

const ui = {
  teamId: TEAMS[0].id,
  home: TEAMS[0],
  away: TEAMS[1],
  difficulty: DIFFICULTY.pro,
  difficultyId: 'pro',
  tactic: TACTICS[0],
  weather: pick(random, WEATHERS),
  coins: career.coins,
  owned: career.owned.slice(),
  cupStage: 0, // 0 QF, 1 SF, 2 F, 3 champion
  cupWon: false,
  controlled: null,
  score: [0, 0],
  clock: 0,
  touch: 'ontouchstart' in window,
};

function upgrades() {
  const up = {};
  for (const id of ui.owned) {
    const item = SHOP.find((s) => s.id === id);
    if (!item) continue;
    if (item.apply.pace) up.pace = (up.pace || 0) + item.apply.pace;
    if (item.apply.gk) up.gk = (up.gk || 0) + item.apply.gk;
    if (item.apply.stamina) up.stamina = item.apply.stamina;
    if (item.apply.shot) up.shot = (up.shot || 0) + item.apply.shot;
  }
  return up;
}

function pickOpponent(excludeIds) {
  const pool = TEAMS.filter((t) => !excludeIds.includes(t.id));
  return pick(random, pool);
}

let world = null;
function newMatch() {
  const exclude = [ui.home.id];
  ui.away = pickOpponent(exclude);
  world = createWorld(createRandom(seed + ui.cupStage * 7919 + Math.floor(random() * 1000)), {
    home: ui.home,
    away: ui.away,
    difficulty: ui.difficulty,
    weather: ui.weather.id,
    tactic: ui.tactic,
    upgrades: upgrades(),
    knockout: true,
  });
  ui.score = world.state.score;
  ui.clock = 0;
}

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  newMatch();
  const scene = stageShot(name, world);
  ui.score = world.state.score;
  ui.clock = world.state.clock;
  ui.controlled = world.state.players[world.state.controlled];
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, ui, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let muted = false;
  let pendingActions = 0; // play actions queued by handleActions, spent by the next frame

  function startMatch() {
    newMatch();
    screen = SCREEN_PLAY;
    audio.unlock();
    announce(`Kick off! ${ui.home.name} against ${ui.away.name}, ${CUP_STAGES[ui.cupStage]}.`);
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const w = world.state;
    career.coins += w.coins;
    ui.coins = career.coins;
    if (w.winner === 0) {
      if (ui.cupStage >= 2) {
        ui.cupWon = true;
        career.cups += 1;
        career.best = 'Champions 🏆';
      } else {
        ui.cupStage += 1;
      }
    }
    saveCareer(career);
    announce(`Full time. ${ui.home.name} ${w.score[0]}, ${ui.away.name} ${w.score[1]}.`);
  }

  function handleTitleKeys(event) {
    // Number keys 1-8 pick a team; D cycles difficulty, T cycles tactic, W weather.
    if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= 8) {
        ui.teamId = TEAMS[n - 1].id;
        ui.home = TEAMS[n - 1];
        audio.click();
      }
    }
    if (event.code === 'KeyD') {
      const ids = Object.keys(DIFFICULTY);
      const next = ids[(ids.indexOf(ui.difficultyId) + 1) % ids.length];
      ui.difficultyId = next;
      ui.difficulty = DIFFICULTY[next];
      audio.click();
    }
    if (event.code === 'KeyT') {
      const next = TACTICS[(TACTICS.indexOf(ui.tactic) + 1) % TACTICS.length];
      ui.tactic = next;
      audio.click();
    }
    if (event.code === 'KeyW') {
      const next = WEATHERS[(WEATHERS.indexOf(ui.weather) + 1) % WEATHERS.length];
      ui.weather = next;
      audio.click();
    }
    if (event.code === 'KeyS') {
      screen = SCREEN_SHOP;
      audio.click();
    }
  }

  function handleShopKeys(event) {
    if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      const item = SHOP[n - 1];
      if (!item) return;
      if (ui.owned.includes(item.id)) return;
      if (item.needs && !ui.owned.includes(item.needs)) return;
      if (career.coins < item.cost) return;
      career.coins -= item.cost;
      ui.owned.push(item.id);
      ui.coins = career.coins;
      saveCareer(career);
      audio.goal();
    }
  }

  window.addEventListener('keydown', (event) => {
    if (screen === SCREEN_TITLE) handleTitleKeys(event);
    else if (screen === SCREEN_SHOP) handleShopKeys(event);
    if (event.code === 'KeyQ' && (screen === SCREEN_PAUSED || screen === SCREEN_OVER || screen === SCREEN_SHOP)) {
      screen = SCREEN_TITLE;
      audio.click();
    }
  });

  canvas.addEventListener('click', (event) => {
    if (screen !== SCREEN_TITLE) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    if (y > 280 && y < 430) {
      const n = Math.floor((x - 140) / 130);
      if (n >= 0 && n < 8) {
        ui.teamId = TEAMS[n].id;
        ui.home = TEAMS[n];
        audio.click();
      }
    }
  });

  function handleActions() {
    const actions = input.takeActions();
    if (input.takeMute()) {
      muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
      return;
    }
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) {
      ui.cupStage = 0;
      ui.cupWon = false;
      startMatch();
      return;
    }
    if (screen === SCREEN_SHOP && (actions & ACTION_CONFIRM)) {
      screen = SCREEN_TITLE;
      return;
    }
    if (screen === SCREEN_OVER && (actions & ACTION_CONFIRM)) {
      if (world.state.winner === 0 && !ui.cupWon) startMatch();
      else if (ui.cupWon) { screen = SCREEN_TITLE; ui.cupWon = false; ui.cupStage = 0; }
      else { screen = SCREEN_TITLE; ui.cupStage = 0; }
      return;
    }
    if (screen === SCREEN_OVER && (actions & ACTION_PASS)) {
      screen = SCREEN_SHOP;
      return;
    }
    if (screen === SCREEN_PLAY && world) {
      if (actions & ACTION_SHOOT) audio.kick(0.7);
      if (actions & ACTION_PASS) audio.pass();
      if (actions & ACTION_TACKLE) audio.tackle();
      // Hand the play actions to the next frame's world step (edge-triggered).
      pendingActions |= actions & (ACTION_PASS | ACTION_SHOOT | ACTION_TACKLE | ACTION_SWITCH);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY && world) {
      const dir = input.direction();
      const held = input.held;
      accumulator += dt;
      let guard = 0;
      // Play actions are spent on the first sub-step only, so one key press is
      // one pass, one shot, one tackle.
      let actions = pendingActions | input.takeActions();
      pendingActions = 0;
      while (accumulator >= STEP && guard < 8) {
        const stepActions = actions;
        actions = 0;
        world.step(STEP, { x: dir.x, y: dir.y, sprint: held.sprint }, stepActions);
        accumulator -= STEP;
        guard += 1;
        for (const ev of world.state.events) {
          if (ev.kind === EVENT_GOAL) { audio.goal(); audio.whistle(false); }
          else if (ev.kind === EVENT_SAVE) { audio.kick(0.4); }
          else if (ev.kind === EVENT_FULLTIME) { audio.whistle(true); endMatch(); }
        }
        if (screen !== SCREEN_PLAY) break;
      }
      ui.score = world.state.score;
      ui.clock = world.state.clock;
      ui.controlled = world.state.players[world.state.controlled];
    }
    const uiForDraw = {
      ...ui,
      cupStage: ui.cupWon ? 'CHAMPIONS 🏆' : CUP_STAGES[ui.cupStage],
    };
    if (world) renderer.draw(world.state, screen, uiForDraw, now / 1000);
    else {
      // Before the first match there is no world; draw the title over a demo world.
      if (!window.__demoWorld) {
        window.__demoWorld = createWorld(createRandom(7), {
          home: TEAMS[0], away: TEAMS[1], difficulty: DIFFICULTY.pro,
          weather: 'clear', tactic: TACTICS[0], upgrades: {}, knockout: true,
        });
        window.__demoWorld.setAutopilot(true);
      }
      const demo = window.__demoWorld;
      demo.step(STEP, { x: 0, y: 0, sprint: false }, 0);
      renderer.draw(demo.state, screen, uiForDraw, now / 1000);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Street Cup. Pick a team, press Enter to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
