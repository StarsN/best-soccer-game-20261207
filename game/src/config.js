// STREET CUP — configuration: field, teams, tactics, shop, difficulty, match rules.
// Every number the match engine, AI and renderer share lives here, so a balance
// change is one edit, not a hunt through the game.
export const STEP = 1 / 60;
export const BEST_KEY = 'streetcup.best';
export const CAREER_KEY = 'streetcup.career.v1';

export const FIELD = {
  width: 960,
  height: 600,
  goalHalf: 62, // half-height of the goal mouth
  goalDepth: 26,
  margin: 46, // pitch inset inside the canvas play area
};

export const MATCH = {
  seconds: 120, // one match = 2 minutes of game clock
  goalCelebration: 2.6,
  kickoffPause: 0.9,
  shootoutRounds: 5,
};

// 8 cup teams. Attack/defence/pace are 1..99 and weight the AI and the
// simulated results of the matches the player is not in.
export const TEAMS = [
  { id: 'ember', name: 'Ember Rovers', short: 'EMB', color: '#e5484d', dark: '#8f1d22', att: 88, def: 82, pace: 86 },
  { id: 'azure', name: 'Azure Tide', short: 'AZU', color: '#2f7fe0', dark: '#174a8f', att: 84, def: 86, pace: 82 },
  { id: 'jade', name: 'Jade Falcons', short: 'JAD', color: '#2fae6e', dark: '#166b3f', att: 82, def: 84, pace: 88 },
  { id: 'solar', name: 'Solar Kings', short: 'SOL', color: '#f5a623', dark: '#9a6206', att: 90, def: 78, pace: 84 },
  { id: 'violet', name: 'Violet Storm', short: 'VIO', color: '#8b5cf6', dark: '#4c2a9e', att: 80, def: 88, pace: 80 },
  { id: 'crimson', name: 'Crimson Wolves', short: 'CRI', color: '#c2255c', dark: '#771233', att: 86, def: 80, pace: 90 },
  { id: 'arctic', name: 'Arctic Foxes', short: 'ARC', color: '#38bdf8', dark: '#155e80', att: 78, def: 90, pace: 78 },
  { id: 'onyx', name: 'Onyx Panthers', short: 'ONY', color: '#475569', dark: '#1e293b', att: 83, def: 83, pace: 83 },
];

export const FIRST_NAMES = ['Leo', 'Max', 'Kai', 'Ravi', 'Theo', 'Hugo', 'Finn', 'Ezra', 'Milo', 'Omar', 'Luca', 'Nico', 'Dario', 'Felix', 'Iker', 'Sven', 'Tomas', 'Yuki'];
export const LAST_NAMES = ['Vane', 'Kaur', 'Silva', 'Okafor', 'Lind', 'Marsh', 'Dube', 'Khan', 'Reyes', 'Novak', 'Costa', 'Berg', 'Hale', 'Frost', 'Quinn', 'Sato', 'Lund', 'Vega'];

// Player roles: 0 GK, 1 DF, 2 MF, 3 FW. Formation slots are fractions of the
// field, measured from the team's own goal, for a team attacking right.
export const FORMATION = [
  { role: 0, x: 0.05, y: 0.5 },
  { role: 1, x: 0.26, y: 0.24 },
  { role: 1, x: 0.26, y: 0.76 },
  { role: 2, x: 0.48, y: 0.5 },
  { role: 3, x: 0.68, y: 0.5 },
];

export const DIFFICULTY = {
  amateur: { label: 'Amateur', aiSpeed: 0.86, aiReact: 0.55, gkReach: 0.9, oppMistake: 0.22 },
  pro: { label: 'Pro', aiSpeed: 1.0, aiReact: 0.8, gkReach: 1.05, oppMistake: 0.12 },
  legend: { label: 'Legend', aiSpeed: 1.12, aiReact: 1.0, gkReach: 1.2, oppMistake: 0.05 },
};

export const TACTICS = [
  { id: 'balanced', name: 'Balanced 2-1-1', desc: 'Even lines, safe passing lanes', press: 0.5, push: 0.5 },
  { id: 'press', name: 'High Press', desc: 'Two hunters swarm the carrier', press: 1.0, push: 0.75 },
  { id: 'counter', name: 'Counter Attack', desc: 'Sit deep, spring the forwards', press: 0.25, push: 0.3 },
  { id: 'overload', name: 'Wing Overload', desc: 'Forwards hug the touchlines', press: 0.6, push: 0.9 },
];

// Shop: coins are earned from matches (win 120, draw 50, goal 25, clean sheet 40).
export const SHOP = [
  { id: 'boots1', name: 'Swift Boots +1', cost: 80, desc: 'Team pace +4', apply: { pace: 4 } },
  { id: 'boots2', name: 'Swift Boots +2', cost: 160, desc: 'Team pace +8', apply: { pace: 8 }, needs: 'boots1' },
  { id: 'gloves1', name: 'Safe Hands Gloves', cost: 100, desc: 'Keeper reach +12%', apply: { gk: 0.12 } },
  { id: 'gloves2', name: 'Safe Hands Pro', cost: 200, desc: 'Keeper reach +25%', apply: { gk: 0.25 }, needs: 'gloves1' },
  { id: 'engine', name: 'Engine Room', cost: 140, desc: 'Stamina drains 30% slower', apply: { stamina: 0.7 } },
  { id: 'finisher', name: 'Finisher School', cost: 180, desc: 'Shot power +15%', apply: { shot: 0.15 } },
];

export const WEATHERS = [
  { id: 'clear', name: 'Clear', ballFriction: 0.985, slide: 1.0, desc: 'Perfect football weather' },
  { id: 'rain', name: 'Rain', ballFriction: 0.975, slide: 1.45, desc: 'Slick pitch — the ball skids, tackles slide long' },
  { id: 'night', name: 'Night', ballFriction: 0.985, slide: 1.0, desc: 'Under the floodlights' },
];

export const SKILLS = [
  { id: 'through', name: 'Through Ball', key: 'X + direction', desc: 'Split the defence with a pass into space' },
  { id: 'chip', name: 'Chip Shot', key: 'Z while sprinting', desc: 'Lift it over a rushing keeper' },
  { id: 'slide', name: 'Slide Tackle', key: 'SPACE', desc: 'Win it back — mistime it and it is a foul' },
  { id: 'driven', name: 'Driven Shot', key: 'Z standing still', desc: 'Low, hard, near post' },
  { id: 'volley', name: 'First-time Volley', key: 'Z as the ball arrives', desc: 'Hit it before it drops' },
  { id: 'skillmove', name: 'Skill Meter', key: 'passes build it', desc: 'Full meter: your next shot cannot be saved wide' },
];
