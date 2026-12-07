// STREET CUP match engine: 5v5 arcade soccer, no drawing and no browser in it.
// step() advances one fixed step and returns event flags; the caller reacts with
// sound, commentary and screens. Ball physics, goals, fouls, corners, free kicks,
// stamina, skill meter and the penalty shootout all live here.
import { FIELD, FORMATION, MATCH, WEATHERS } from './config.js';
import { pick } from './random.js';

export const EVENT_GOAL = 1;
export const EVENT_SAVE = 2;
export const EVENT_FOUL = 4;
export const EVENT_CORNER = 8;
export const EVENT_KICKOFF = 16;
export const EVENT_FULLTIME = 32;
export const EVENT_SHOOTOUT = 64;
export const EVENT_PASS = 128;

const GOAL_TOP = FIELD.height / 2 - FIELD.goalHalf;
const GOAL_BOT = FIELD.height / 2 + FIELD.goalHalf;
const PITCH_LEFT = FIELD.margin;
const PITCH_RIGHT = FIELD.width - FIELD.margin;
const PITCH_TOP = FIELD.margin;
const PITCH_BOT = FIELD.height - FIELD.margin;

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

export function createWorld(random, opts) {
  const home = opts.home; // team object (player)
  const away = opts.away;
  const diff = opts.difficulty;
  const weather = WEATHERS.find((w) => w.id === opts.weather) || WEATHERS[0];
  const tactic = opts.tactic;
  const upgrades = opts.upgrades || {};

  const players = [];
  for (let t = 0; t < 2; t += 1) {
    const team = t === 0 ? home : away;
    const attackingRight = t === 0; // home attacks right in the first half
    for (let i = 0; i < 5; i += 1) {
      const slot = FORMATION[i];
      const fx = attackingRight ? slot.x : 1 - slot.x;
      const fname = pick(random, ['Leo', 'Max', 'Kai', 'Ravi', 'Theo', 'Hugo', 'Finn', 'Ezra', 'Milo', 'Omar', 'Luca', 'Nico', 'Dario', 'Felix', 'Iker', 'Sven', 'Tomas', 'Yuki']);
      const lname = pick(random, ['Vane', 'Kaur', 'Silva', 'Okafor', 'Lind', 'Marsh', 'Dube', 'Khan', 'Reyes', 'Novak', 'Costa', 'Berg', 'Hale', 'Frost', 'Quinn', 'Sato', 'Lund', 'Vega']);
      players.push({
        team: t, idx: i, role: slot.role, name: `${fname} ${lname}`,
        number: i === 0 ? 1 : [4, 5, 8, 9][i - 1],
        x: PITCH_LEFT + fx * (PITCH_RIGHT - PITCH_LEFT),
        y: PITCH_TOP + slot.y * (PITCH_BOT - PITCH_TOP),
        vx: 0, vy: 0, dirX: attackingRight ? 1 : -1, dirY: 0,
        stamina: 100, state: 'hold', intent: 'Holding shape',
        slideT: 0, diveT: 0, diveX: 0, diveY: 0, aiT: random() * 0.2,
        homeX: 0, homeY: 0, speed: 0, frozen: 0, shotCd: 0,
      });
    }
  }
  for (const p of players) { p.homeX = p.x; p.homeY = p.y; }

  const ball = { x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0, loose: 0 };
  const stats = [
    { shots: 0, passes: 0, completed: 0, possession: 0, fouls: 0, tackles: 0, saves: 0 },
    { shots: 0, passes: 0, completed: 0, possession: 0, fouls: 0, tackles: 0, saves: 0 },
  ];
  const state = {
    players, ball, stats,
    score: [0, 0], clock: 0, phase: 'kickoff', phaseT: MATCH.kickoffPause,
    kickoffTeam: 0, controlled: 3, // index into home players (the forward starts on the ball)
    skill: 0, coins: 0, scorers: [],
    events: [], // {kind, text} consumed by the caller
    shootout: null, // {round, kicks:[{team, scored}], turn, state}
    weather, tactic, diff, upgrades,
    commentary: [],
    winner: -1, // -1 undecided, 0 home, 1 away, 2 draw
    autopilot: false,
    goalFlash: 0, lastGoalTeam: -1,
  };

  function teamOf(p) { return p.team; }
  function goalX(team) { return team === 0 ? PITCH_LEFT : PITCH_RIGHT; } // goal a team defends
  function attackDir(team) { return team === 0 ? 1 : -1; }
  function say(text) {
    state.commentary.push(text);
    if (state.commentary.length > 5) state.commentary.shift();
  }
  function emit(kind, text) {
    state.events.push({ kind, text });
    if (text) say(text);
  }

  function baseSpeed(p) {
    const team = p.team === 0 ? home : away;
    let s = 150 + (team.pace - 80) * 1.6 + (p.role === 3 ? 12 : 0) + (p.role === 0 ? -18 : 0);
    if (p.team === 0 && upgrades.pace) s += upgrades.pace * 2.2;
    if (p.stamina < 30) s *= 0.82;
    return s;
  }

  function placeKickoff(team) {
    for (const p of players) { p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.slideT = 0; p.diveT = 0; p.state = 'hold'; }
    ball.x = FIELD.width / 2; ball.y = FIELD.height / 2; ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    ball.owner = players[team * 5 + 3];
    ball.lastTouch = team;
    state.phase = 'kickoff';
    state.phaseT = MATCH.kickoffPause;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = 0;
    state.scorers = [];
    state.skill = 0;
    state.coins = 0;
    state.winner = -1;
    state.shootout = null;
    state.commentary = [];
    for (const s of stats) { s.shots = 0; s.passes = 0; s.completed = 0; s.possession = 0; s.fouls = 0; s.tackles = 0; s.saves = 0; }
    placeKickoff(0);
  }

  // ---- AI ----
  function nearestTeammate(p, includeGk) {
    let best = null;
    let bd = Infinity;
    for (const q of players) {
      if (q.team !== p.team || q === p) continue;
      if (!includeGk && q.role === 0) continue;
      const d = dist(q.x, q.y, ball.x, ball.y);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }
  function nearestToBall(team) {
    let best = null;
    let bd = Infinity;
    for (const q of players) {
      if (q.team !== team || q.role === 0) continue;
      const d = dist(q.x, q.y, ball.x, ball.y);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }
  function gkOf(team) { return players[team * 5]; }

  // Where a player wants to be when their team has the ball: formation slot
  // shifted toward the ball, forwards pushing up on the overlap.
  function supportPos(p) {
    const dir = attackDir(p.team);
    const ballPull = 0.32;
    let tx = p.homeX + (ball.x - p.homeX) * ballPull;
    let ty = p.homeY + (ball.y - p.homeY) * 0.45;
    if (p.role === 3) tx += dir * 70 * tactic.push;
    if (p.role === 2) tx += dir * 30;
    return { x: clamp(tx, PITCH_LEFT + 10, PITCH_RIGHT - 10), y: clamp(ty, PITCH_TOP + 10, PITCH_BOT - 10) };
  }

  function aiDecide(p, dt) {
    p.aiT -= dt;
    if (p.aiT > 0) return;
    p.aiT = 0.15 + random() * 0.1;
    const myTeamHasBall = ball.owner && ball.owner.team === p.team;
    const oppGoalX = goalX(1 - p.team);
    const myGoalX = goalX(p.team);

    if (p.role === 0) {
      // Goalkeeper: hold the line between ball and goal, dive on a fast shot.
      const gx = myGoalX + (p.team === 0 ? 14 : -14);
      const gy = clamp(FIELD.height / 2 + (ball.y - FIELD.height / 2) * 0.35, GOAL_TOP + 8, GOAL_BOT - 8);
      p.tx = gx; p.ty = gy;
      p.state = 'hold'; p.intent = 'Guarding the line';
      const ballToGoal = Math.abs(ball.x - myGoalX);
      const shotSpeed = Math.hypot(ball.vx, ball.vy);
      const headingHere = (p.team === 0 && ball.vx < -260) || (p.team === 1 && ball.vx > 260);
      if (ball.owner === null && shotSpeed > 300 && headingHere && ballToGoal < 320) {
        // Dive at the interception point.
        const t = clamp(ballToGoal / Math.max(shotSpeed, 1), 0, 1);
        p.diveX = clamp(ball.x + ball.vx * t * 0.45, PITCH_LEFT, PITCH_RIGHT);
        p.diveY = clamp(ball.y + ball.vy * t * 0.45, GOAL_TOP - 20, GOAL_BOT + 20);
        p.diveT = 0.55;
        p.state = 'dive';
        p.intent = 'DIVING for the save!';
      }
      return;
    }

    if (ball.owner === p) {
      // On the ball: dribble toward goal, shoot when close, pass when pressed.
      const dGoal = dist(p.x, p.y, oppGoalX, FIELD.height / 2);
      const presser = nearestToBall(1 - p.team);
      const pressed = presser && dist(presser.x, presser.y, p.x, p.y) < 46;
      p.state = 'carry'; p.intent = dGoal < 210 ? 'Lining up the shot' : pressed ? 'Looking for the pass' : 'Driving at goal';
      p.tx = oppGoalX; p.ty = FIELD.height / 2 + (random() - 0.5) * 90;
      if (dGoal < 200 && p.shotCd <= 0 && random() < 0.16 * diff.aiReact) {
        p.shotCd = 2.5;
        shoot(p, false);
      } else if (pressed && random() < 0.6) {
        pass(p, null);
      }
      return;
    }

    if (myTeamHasBall) {
      // Off the ball, attacking: make runs, offer lanes.
      const sp = supportPos(p);
      p.tx = sp.x; p.ty = sp.y;
      if (p.role === 3 && random() < 0.12) {
        p.tx = clamp(p.homeX + attackDir(p.team) * 190, PITCH_LEFT + 10, PITCH_RIGHT - 10);
        p.state = 'run'; p.intent = 'MAKING THE RUN in behind!';
      } else {
        p.state = 'support'; p.intent = 'Offering a lane';
      }
      return;
    }

    // Defending.
    const carrier = ball.owner;
    const pressCount = p.team === 1 ? 2 : 1; // CPU sends two hunters on high press
    const hunters = [];
    for (const q of players) {
      if (q.team === p.team && q.role !== 0) hunters.push(q);
    }
    hunters.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const isHunter = hunters.indexOf(p) < (tactic.press > 0.7 ? 2 : 1);
    if (carrier && isHunter) {
      p.tx = carrier.x; p.ty = carrier.y;
      p.state = 'press'; p.intent = 'PRESSING the carrier';
      // Slide in when close and the moment looks right.
      if (dist(p.x, p.y, carrier.x, carrier.y) < 34 && random() < 0.25 * diff.aiReact) slideTackle(p);
    } else if (carrier) {
      // Mark the nearest attacker, goalside.
      const mark = nearestTeammate(carrier, false);
      if (mark) {
        p.tx = (mark.x + myGoalX) / 2;
        p.ty = (mark.y + FIELD.height / 2) / 2;
        p.state = 'mark'; p.intent = `MARKING ${mark.name.split(' ')[0].toUpperCase()} #${mark.number}`;
      } else {
        p.tx = p.homeX; p.ty = p.homeY;
        p.state = 'hold'; p.intent = 'Holding shape';
      }
    } else {
      // Loose ball: nearest chases, rest hold.
      const chaser = nearestToBall(p.team);
      if (chaser === p) {
        p.tx = ball.x; p.ty = ball.y;
        p.state = 'press'; p.intent = 'Chasing the loose ball';
      } else {
        p.tx = p.homeX; p.ty = p.homeY;
        p.state = 'hold'; p.intent = 'Holding shape';
      }
    }
  }

  function moveToward(p, tx, ty, dt, speedMul) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
    const sp = baseSpeed(p) * (speedMul || 1) * (p.team === 1 ? diff.aiSpeed : 1);
    p.vx = (dx / d) * sp;
    p.vy = (dy / d) * sp;
    p.dirX = dx / d;
    p.dirY = dy / d;
  }

  function drainStamina(p, dt, sprinting) {
    const rate = sprinting ? 9 : 1.1;
    const mul = upgrades.stamina || 1;
    p.stamina = clamp(p.stamina - rate * mul * dt, 0, 100);
    if (!sprinting && p.stamina < 100) p.stamina = clamp(p.stamina + 2.2 * dt, 0, 100);
  }

  // ---- Ball actions ----
  function pass(from, dirHint) {
    // Pick the teammate best aligned with the hint direction (or the most
    // forward one), lead the ball to where they will be.
    let best = null;
    let bestScore = -Infinity;
    for (const q of players) {
      if (q.team !== from.team || q === from || q.role === 0) continue;
      const dx = q.x - from.x;
      const dy = q.y - from.y;
      const d = Math.hypot(dx, dy);
      if (d < 30) continue;
      let align = 1;
      if (dirHint) {
        const hx = dirHint.x;
        const hy = dirHint.y;
        const hl = Math.hypot(hx, hy) || 1;
        align = (dx * hx + dy * hy) / (d * hl);
      } else {
        align = (dx * attackDir(from.team)) / d; // forward
      }
      const score = align * 2 - d / 500 + (q.role === 3 ? 0.25 : 0);
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (!best) return false;
    const lead = 0.22;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const d = Math.hypot(dx, dy);
    const speed = clamp(d * 3.4, 260, 560);
    ball.vx = (dx / d) * speed;
    ball.vy = (dy / d) * speed;
    ball.owner = null;
    ball.loose = 0.6;
    ball.lastTouch = from.team;
    stats[from.team].passes += 1;
    state.passTarget = best;
    emit(EVENT_PASS, null);
    return true;
  }

  function shoot(from, chip) {
    const oppGoalX = goalX(1 - from.team);
    const aimY = FIELD.height / 2 + (random() - 0.5) * (FIELD.goalHalf * 1.7);
    const dx = oppGoalX - ball.x;
    const dy = aimY - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    let power = 560 + random() * 160;
    if (upgrades.shot) power *= 1 + upgrades.shot;
    if (state.skill >= 100) power *= 1.12; // full skill meter: unstoppable placement
    ball.vx = (dx / d) * power;
    ball.vy = (dy / d) * power;
    if (chip) { ball.z = 1; ball.vz = 260; }
    ball.owner = null;
    ball.loose = 0.8;
    ball.lastTouch = from.team;
    stats[from.team].shots += 1;
    if (state.skill >= 100) state.skill = 0;
  }

  function slideTackle(p) {
    if (p.slideT > 0 || p.frozen > 0) return;
    p.slideT = 0.55;
    p.state = 'slide';
    p.intent = 'SLIDE TACKLE!';
    const sp = 340;
    p.vx = p.dirX * sp;
    p.vy = p.dirY * sp;
    stats[p.team].tackles += 1;
  }

  function awardFreeKick(team, x, y, reason) {
    ball.x = clamp(x, PITCH_LEFT + 30, PITCH_RIGHT - 30);
    ball.y = clamp(y, PITCH_TOP + 30, PITCH_BOT - 30);
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    const taker = players[team * 5 + 2];
    taker.x = ball.x - attackDir(team) * 26;
    taker.y = ball.y;
    ball.owner = taker;
    state.phase = 'foul';
    state.phaseT = 1.1;
    emit(EVENT_FOUL, `FOUL! ${reason} — free kick.`);
  }

  function awardCorner(team, side) {
    const cx = team === 0 ? PITCH_RIGHT - 6 : PITCH_LEFT + 6;
    const cy = side < 0 ? PITCH_TOP + 6 : PITCH_BOT - 6;
    ball.x = cx; ball.y = cy; ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    const taker = players[team * 5 + 2];
    taker.x = cx - attackDir(team) * 30;
    taker.y = cy + (side < 0 ? 26 : -26);
    ball.owner = taker;
    state.phase = 'corner';
    state.phaseT = 1.0;
    emit(EVENT_CORNER, `Corner! ${team === 0 ? home.name : away.name} swing it in.`);
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.lastGoalTeam = team;
    state.goalFlash = 1;
    const scorer = ball.lastTouch === team ? players[team * 5 + 3] : null;
    const scorerName = scorer ? `${scorer.name} #${scorer.number}` : 'an own goal';
    state.scorers.push({ team, name: scorerName, clock: state.clock });
    const mins = Math.floor(state.clock / 60);
    const secs = Math.floor(state.clock % 60);
    emit(EVENT_GOAL, `GOAL! ${team === 0 ? home.name : away.name} ${state.score[0]}-${state.score[1]} — ${scorerName} (${mins}:${String(secs).padStart(2, '0')})`);
    state.coins += team === 0 ? 25 : 0;
    state.skill = clamp(state.skill + 10, 0, 100);
    state.phase = 'goal';
    state.phaseT = MATCH.goalCelebration;
    ball.owner = null;
    ball.vx = 0; ball.vy = 0;
    // Celebrate: scorer and mates run to the corner.
    for (const p of players) {
      if (p.team === team) { p.state = 'celebrate'; p.intent = 'CELEBRATING!'; }
    }
  }

  function checkGoalAndBounds() {
    // Goal mouths.
    if (ball.x <= PITCH_LEFT && ball.y > GOAL_TOP && ball.y < GOAL_BOT) {
      goalScored(1); // away attacked left
      return true;
    }
    if (ball.x >= PITCH_RIGHT && ball.y > GOAL_TOP && ball.y < GOAL_BOT) {
      goalScored(0);
      return true;
    }
    // Behind the goal line, outside the mouth: goal kick or corner.
    if (ball.x < PITCH_LEFT - 4 || ball.x > PITCH_RIGHT + 4) {
      const attacking = ball.x > PITCH_RIGHT ? 0 : 1;
      if (ball.lastTouch === attacking) {
        // Goal kick: keeper takes it.
        const gk = gkOf(1 - attacking);
        ball.x = goalX(1 - attacking) + (attacking === 0 ? 26 : -26);
        ball.y = FIELD.height / 2;
        ball.vx = 0; ball.vy = 0;
        ball.owner = gk;
        state.phase = 'kickoff';
        state.phaseT = 0.7;
      } else {
        awardCorner(attacking, ball.y < FIELD.height / 2 ? -1 : 1);
      }
      return true;
    }
    // Touchlines: throw-in to the team that did not touch it last.
    if (ball.y < PITCH_TOP - 4 || ball.y > PITCH_BOT + 4) {
      const team = 1 - ball.lastTouch;
      ball.y = clamp(ball.y, PITCH_TOP + 2, PITCH_BOT - 2);
      ball.x = clamp(ball.x, PITCH_LEFT + 20, PITCH_RIGHT - 20);
      ball.vx = 0; ball.vy = 0;
      const taker = nearestToBall(team);
      if (taker) { taker.x = ball.x; taker.y = ball.y + (ball.y < FIELD.height / 2 ? 24 : -24); ball.owner = taker; }
      state.phase = 'kickoff';
      state.phaseT = 0.6;
      return true;
    }
    return false;
  }

  function stepBall(dt) {
    if (ball.owner) {
      // Dribble: ball glued slightly ahead of the carrier.
      const o = ball.owner;
      ball.x = o.x + o.dirX * 15;
      ball.y = o.y + o.dirY * 15;
      ball.vx = 0; ball.vy = 0;
      ball.z = Math.max(0, ball.z - 120 * dt);
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= weather.ballFriction;
    ball.vy *= weather.ballFriction;
    if (ball.z > 0 || ball.vz > 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 900 * dt;
      if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
    }
    if (ball.loose > 0) ball.loose -= dt;
    // Side walls bounce (except the goal mouths, handled by checkGoalAndBounds).
    if ((ball.y < PITCH_TOP && !(ball.x < PITCH_LEFT || ball.x > PITCH_RIGHT)) || ball.y > PITCH_BOT) {
      // handled below by throw-in; keep inside for now
    }
    if (ball.y < PITCH_TOP + 2 && ball.x > PITCH_LEFT && ball.x < PITCH_RIGHT) { ball.y = PITCH_TOP + 2; ball.vy = Math.abs(ball.vy) * 0.5; }
    if (ball.y > PITCH_BOT - 2 && ball.x > PITCH_LEFT && ball.x < PITCH_RIGHT) { ball.y = PITCH_BOT - 2; ball.vy = -Math.abs(ball.vy) * 0.5; }
  }

  function tryCollect() {
    if (ball.owner || ball.loose > 0.25) return;
    for (const p of players) {
      if (p.slideT > 0 || p.diveT > 0 || p.frozen > 0) continue;
      const reach = p.role === 0 ? 30 : 20;
      if (dist(p.x, p.y, ball.x, ball.y) < reach && ball.z < 26) {
        ball.owner = p;
        ball.lastTouch = p.team;
        if (state.passTarget === p) {
          stats[p.team].completed += 1;
          state.skill = clamp(state.skill + 4, 0, 100);
          state.passTarget = null;
        }
        // Auto-switch control to the receiver when the player team gains it.
        if (p.team === 0) state.controlled = p.idx;
        return;
      }
    }
  }

  function stepPlayers(dt, inputDir, actions) {
    const controlled = players[state.controlled];
    for (const p of players) {
      if (p.frozen > 0) { p.frozen -= dt; continue; }
      if (p.shotCd > 0) p.shotCd -= dt;
      if (p.slideT > 0) {
        p.slideT -= dt;
        p.x += p.vx * dt * weather.slide;
        p.y += p.vy * dt * weather.slide;
        p.x = clamp(p.x, PITCH_LEFT - 6, PITCH_RIGHT + 6);
        p.y = clamp(p.y, PITCH_TOP - 6, PITCH_BOT + 6);
        if (p.slideT <= 0) { p.vx = 0; p.vy = 0; }
        continue;
      }
      if (p.diveT > 0) {
        p.diveT -= dt;
        const k = 1 - p.diveT / 0.55;
        p.x += (p.diveX - p.x) * Math.min(1, dt * 14);
        p.y += (p.diveY - p.y) * Math.min(1, dt * 14);
        if (p.diveT <= 0) { p.state = 'hold'; p.intent = 'Back on his feet'; }
        continue;
      }
      const isControlled = p === controlled && p.team === 0 && !state.autopilot;
      if (isControlled) {
        const sprinting = inputDir.sprint && p.stamina > 5;
        const sp = sprinting ? 1.32 : 1;
        if (inputDir.x !== 0 || inputDir.y !== 0) {
          p.vx = inputDir.x * baseSpeed(p) * sp;
          p.vy = inputDir.y * baseSpeed(p) * sp;
          p.dirX = inputDir.x;
          p.dirY = inputDir.y;
          p.state = sprinting ? 'sprint' : 'carry';
          p.intent = ball.owner === p ? 'On the ball — you' : 'You — chasing';
        } else {
          p.vx *= 0.8; p.vy *= 0.8;
          p.state = 'hold'; p.intent = 'You — waiting';
        }
        p.x = clamp(p.x + p.vx * dt, PITCH_LEFT - 6, PITCH_RIGHT + 6);
        p.y = clamp(p.y + p.vy * dt, PITCH_TOP - 6, PITCH_BOT + 6);
        drainStamina(p, dt, sprinting);
        continue;
      }
      // AI-driven player.
      aiDecide(p, dt);
      const sprint = p.state === 'press' || p.state === 'run';
      moveToward(p, p.tx ?? p.homeX, p.ty ?? p.homeY, dt, sprint ? 1.18 : 1);
      p.x = clamp(p.x + p.vx * dt, PITCH_LEFT - 6, PITCH_RIGHT + 6);
      p.y = clamp(p.y + p.vy * dt, PITCH_TOP - 6, PITCH_BOT + 6);
      drainStamina(p, dt, sprint);
    }

    // Controlled-player actions.
    if (controlled && controlled.team === 0 && !state.autopilot) {
      if (actions & 2 /* pass */) { if (ball.owner === controlled) { pass(controlled, inputDir.x || inputDir.y ? inputDir : null); } }
      if (actions & 4 /* shoot */) {
        if (ball.owner === controlled) {
          shoot(controlled, inputDir.sprint);
        }
      }
      if (actions & 8 /* tackle */) {
        if (ball.owner !== controlled) slideTackle(controlled);
      }
      if (actions & 16 /* switch */) {
        // Switch to the home outfield player nearest the ball.
        const c = nearestToBall(0);
        if (c) state.controlled = c.idx;
      }
    }
    // Autopilot for the home team in screenshot mode: the forward shoots, others pass.
    if (state.autopilot && ball.owner && ball.owner.team === 0) {
      const carrier = ball.owner;
      const dGoal = dist(carrier.x, carrier.y, goalX(1), FIELD.height / 2);
      if (dGoal < 190 && carrier.shotCd <= 0 && random() < 0.02) { carrier.shotCd = 2.5; shoot(carrier, false); }
      else if (random() < 0.004) pass(carrier, null);
    }
  }

  function stepTackles(dt) {
    // Sliding players vs the carrier: clean win, or a foul.
    for (const p of players) {
      if (p.slideT <= 0) continue;
      const carrier = ball.owner;
      if (!carrier || carrier.team === p.team) continue;
      if (dist(p.x, p.y, carrier.x, carrier.y) < 30 && ball.z < 20) {
        const clean = random() > 0.3; // 70% clean
        if (clean) {
          ball.owner = p;
          ball.lastTouch = p.team;
          if (p.team === 0) state.controlled = p.idx;
          p.slideT = 0;
          emit(0, `${p.name.split(' ')[0]} wins it with a crunching tackle!`);
        } else {
          stats[p.team].fouls += 1;
          p.slideT = 0;
          awardFreeKick(carrier.team, carrier.x, carrier.y, `${p.name.split(' ')[0]} went through the man`);
        }
        return;
      }
    }
  }

  function stepShootout(dt) {
    const so = state.shootout;
    if (!so) return;
    so.t -= dt;
    if (so.t > 0) return;
    if (so.state === 'intro') {
      so.state = 'kick';
      so.t = 1.4;
      // The taker is decided: alternate, home first.
      so.kick = { team: so.kicks.length % 2 === 0 ? 0 : 1, scored: false, resolved: false };
      return;
    }
    if (so.state === 'kick' && !so.kick.resolved) {
      so.kick.resolved = true;
      const k = so.kick;
      // Aim: player picks with left/right before the kick in real play; here the
      // sim picks a corner; the keeper dives to a corner; same corner = save.
      const aim = Math.floor(random() * 3); // 0 left, 1 centre, 2 right
      const dive = Math.floor(random() * 3);
      const gkSkill = k.team === 0 ? diff.gkReach : 1 + (upgrades.gk || 0);
      const saved = aim === dive && random() < 0.55 * gkSkill;
      const missed = !saved && random() < 0.12;
      k.scored = !saved && !missed;
      k.aim = aim; k.dive = dive; k.saved = saved; k.missed = missed;
      so.kicks.push(k);
      emit(EVENT_SHOOTOUT, k.scored
        ? `PENALTY SCORED — ${k.team === 0 ? home.name : away.name} bury it!`
        : saved ? 'SAVED! The keeper guesses right!' : 'OFF TARGET! It flies wide!');
      so.state = 'result';
      so.t = 1.6;
      return;
    }
    if (so.state === 'result') {
      const homeKicks = so.kicks.filter((k) => k.team === 0);
      const awayKicks = so.kicks.filter((k) => k.team === 1);
      const hs = homeKicks.filter((k) => k.scored).length;
      const as = awayKicks.filter((k) => k.scored).length;
      let done = false;
      let winner = -1;
      if (homeKicks.length >= MATCH.shootoutRounds && awayKicks.length >= MATCH.shootoutRounds) {
        // Past five each: sudden death — decide only after a level pair of kicks.
        if (homeKicks.length === awayKicks.length && hs !== as) { done = true; winner = hs > as ? 0 : 1; }
      } else {
        const hr = MATCH.shootoutRounds - homeKicks.length;
        const ar = MATCH.shootoutRounds - awayKicks.length;
        if (hs > as + ar) { done = true; winner = 0; }
        else if (as > hs + hr) { done = true; winner = 1; }
      }
      if (done) {
        state.winner = winner;
        state.phase = 'fulltime';
        emit(EVENT_FULLTIME, `Shootout ${hs}-${as} — ${winner === 0 ? home.name : away.name} win the shootout!`);
        return;
      }
      so.state = 'intro';
      so.t = 0.9;
    }
  }

  function step(dt, inputDir, actions) {
    state.events = [];
    if (state.phase === 'fulltime') return 0;
    if (state.shootout) { stepShootout(dt); return 0; }

    if (state.phase === 'kickoff' || state.phase === 'foul' || state.phase === 'corner') {
      state.phaseT -= dt;
      if (state.phaseT <= 0) state.phase = 'play';
      // Frozen tableau while the phase counts down; players may still shuffle.
      return 0;
    }
    if (state.phase === 'goal') {
      state.phaseT -= dt;
      state.goalFlash = Math.max(0, state.goalFlash - dt * 0.8);
      // Ball stays dead; players celebrate.
      for (const p of players) {
        if (p.team === state.lastGoalTeam && p.state === 'celebrate') {
          p.x += Math.sin(state.clock * 6 + p.idx) * 12 * dt;
        }
      }
      if (state.phaseT <= 0) placeKickoff(1 - state.lastGoalTeam);
      return 0;
    }

    state.clock += dt;
    if (state.clock >= MATCH.seconds) {
      if (state.score[0] === state.score[1] && opts.knockout) {
        state.shootout = { kicks: [], state: 'intro', t: 1.2, kick: null };
        state.phase = 'shootout';
        emit(EVENT_SHOOTOUT, 'Full time, all square — it goes to PENALTIES!');
        return 0;
      }
      state.phase = 'fulltime';
      state.winner = state.score[0] > state.score[1] ? 0 : state.score[0] < state.score[1] ? 1 : 2;
      state.coins += state.winner === 0 ? 120 : state.winner === 2 ? 50 : 0;
      if (state.winner === 0 && state.score[1] === 0) state.coins += 40;
      emit(EVENT_FULLTIME, state.winner === 0 ? `FULL TIME — ${home.name} win ${state.score[0]}-${state.score[1]}!`
        : state.winner === 1 ? `FULL TIME — ${away.name} win ${state.score[1]}-${state.score[0]}.`
        : `FULL TIME — ${state.score[0]}-${state.score[1]}, honours even.`);
      return EVENT_FULLTIME;
    }

    stepPlayers(dt, inputDir || { x: 0, y: 0, sprint: false }, actions || 0);
    stepBall(dt);
    stepTackles(dt);
    tryCollect();

    // Possession clock.
    if (ball.owner) stats[ball.owner.team].possession += 1;

    // GK save: a diving keeper (or one in the way) smothers a fast ball.
    for (const p of players) {
      if (p.role !== 0) continue;
      if (ball.owner) continue;
      if (Math.hypot(ball.vx, ball.vy) < 240) continue;
      const reach = 34 * (p.team === 1 ? diff.gkReach : 1 + (upgrades.gk || 0));
      if (dist(p.x, p.y, ball.x, ball.y) < reach && ball.z < 30) {
        ball.vx = -ball.vx * 0.25;
        ball.vy = -ball.vy * 0.25 + (random() - 0.5) * 160;
        ball.lastTouch = p.team;
        stats[p.team].saves += 1;
        emit(EVENT_SAVE, `WHAT A SAVE! ${p.name.split(' ')[0]} gets a strong hand to it!`);
      }
    }

    if (checkGoalAndBounds()) {
      if (state.phase === 'goal') return EVENT_GOAL;
      return 0;
    }
    return 0;
  }

  reset();
  return {
    state, reset, step, pass, shoot, slideTackle,
    placeKickoff,
    home, away,
    // Test/screenshot helpers.
    setAutopilot(v) { state.autopilot = v; },
    forceScore(a, b) { state.score = [a, b]; },
    forceClock(t) { state.clock = t; },
  };
}
