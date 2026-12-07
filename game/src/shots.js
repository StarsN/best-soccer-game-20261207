// The screenshot scenes behind ?shot=climax|play|tactics|end. Each one plays the
// real rules forward from a fresh world with the autopilot driving both teams, so
// the frame is what a real match looks like and the same seed always gives the
// same frame. The cover (climax) waits for a home goal in the closing minutes,
// so the first screenshot is a goal celebration, not a menu.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;

/** Step the world forward for up to `seconds`, stopping early when `stop()` is true. */
function runFor(world, seconds, stop) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    world.step(SAMPLE, { x: 0, y: 0, sprint: false }, 0);
    if (stop && stop()) return true;
  }
  return !!(stop && stop());
}

export function stageShot(name, world) {
  world.setAutopilot(true);
  world.reset();
  if (name === 'play') {
    runFor(world, 34);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'tactics') {
    runFor(world, 12);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    runFor(world, 200, () => world.state.phase === 'fulltime');
    return { screen: SCREEN_OVER };
  }
  // climax (default): a home goal late on, then the celebration frame.
  let scored = runFor(world, 112, () => world.state.phase === 'goal' && world.state.lastGoalTeam === 0);
  // If open play did not produce one, manufacture the moment through the real
  // rules: the forward, six yards out, shooting again and again until one
  // beats the keeper — close range beats the dive most attempts.
  for (let attempt = 0; attempt < 6 && !scored; attempt += 1) {
    const fwd = world.state.players[3];
    const gk = world.state.players[5];
    world.state.ball.owner = fwd;
    fwd.x = 960 - 46 - 64;
    fwd.y = 300 + (attempt - 2) * 22;
    fwd.dirX = 1; fwd.dirY = 0;
    world.state.ball.x = fwd.x + 15;
    world.state.ball.y = fwd.y;
    gk.x = 960 - 46 - 14;
    gk.y = 300 - (attempt - 2) * 18;
    world.shoot(fwd, false);
    scored = runFor(world, 3, () => world.state.phase === 'goal' && world.state.lastGoalTeam === 0);
    if (world.state.phase === 'goal' && world.state.lastGoalTeam !== 0) {
      // An away goal interrupted the attempt; play on to the next try.
      runFor(world, 3);
    }
  }
  // Let the celebration breathe for a beat so the banner and the crowd read.
  runFor(world, 0.5);
  return { screen: SCREEN_PLAY };
}
