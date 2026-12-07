// Liga Senja — configuration: the pitch, the two teams, the match rules.
// Every number a designer would tune lives here, above the physics.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const BALL_RADIUS = 9;

// The pitch: a wide top-down field with room for the stands around it.
export const PITCH = { x: 48, y: 104, width: 1184, height: 576 };
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 30;
export const PITCH_CENTER = {
  x: PITCH.x + PITCH.width / 2,
  y: PITCH.y + PITCH.height / 2,
};

// Movement and the ball.
export const PLAYER_RADIUS = 17;
export const STRIKER_RADIUS = 19;
export const WALK_SPEED = 235;
export const SPRINT_SPEED = 345;
export const AI_SPEED = 228;
export const GOALKEEPER_SPEED = 210;
export const GOALKEEPER_DIVE_SPEED = 370;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 32;
export const STAMINA_REGEN = 20;
export const KICK_RANGE = 56;
export const KICK_MIN_POWER = 300;
export const KICK_MAX_POWER = 900;
export const KICK_CHARGE_SECONDS = 0.7;
export const TACKLE_RANGE = 40;
export const TACKLE_COOLDOWN = 0.8;
export const BALL_FRICTION = 1.35;
export const BALL_MAX_SPEED = 1050;

// Timings for the match flow.
export const KICKOFF_SECONDS = 1.6;
export const GOAL_CELEBRATION_SECONDS = 2.8;
export const FINAL_WHISTLE_SECONDS = 1.2;

// The two teams. Elang Senja (the player) attacks the right goal; Badak Biru
// (the AI) attacks the left. Goalkeepers wear their own colour, as in real football.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'ELANG SENJA',
    short: 'SENJA',
    color: '#FFC107',
    dark: '#C49000',
    numberColor: '#111111',
    keeperColor: '#E53935',
    keeperNumberColor: '#FFFFFF',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'BADAK BIRU',
    short: 'BADAK',
    color: '#1565C0',
    dark: '#0D3B66',
    numberColor: '#FFFFFF',
    keeperColor: '#FB8C00',
    keeperNumberColor: '#1A1A1A',
    attacksRight: false,
  },
};

// One entry per player: number, bird/rhino name, role, kickoff spot.
// Spots are for the home side (defending the left goal); the away side mirrors them.
export const SQUAD = [
  { number: 1, name: 'Rajawali', role: 'KIPER', keeper: true, x: 104, y: 392 },
  { number: 2, name: 'Garuda', role: 'BEK', keeper: false, x: 320, y: 238 },
  { number: 3, name: 'Camar', role: 'BEK', keeper: false, x: 320, y: 546 },
  { number: 4, name: 'Alap-alap', role: 'GELANDANG', keeper: false, x: 520, y: 392 },
  { number: 5, name: 'Bondol', role: 'STRIKER', keeper: false, x: 600, y: 392 },
];

// The away team's names (same numbers, roles and spots as SQUAD, mirrored).
export const AWAY_SQUAD = [
  { number: 1, name: 'Tanduk', role: 'KIPER', keeper: true, x: 104, y: 392 },
  { number: 2, name: 'Baja', role: 'BEK', keeper: false, x: 320, y: 238 },
  { number: 3, name: 'Cula', role: 'BEK', keeper: false, x: 320, y: 546 },
  { number: 4, name: 'Gempur', role: 'GELANDANG', keeper: false, x: 520, y: 392 },
  { number: 5, name: 'Tangguh', role: 'STRIKER', keeper: false, x: 600, y: 392 },
];
export const KIT_VARIANTS = [
  { shoe: '#FFFFFF', band: null, size: 0 },
  { shoe: '#111111', band: '#FFFFFF', size: 1 },
  { shoe: '#E53935', band: null, size: -1 },
  { shoe: '#FFFFFF', band: '#111111', size: 2 },
  { shoe: '#111111', band: '#FFD54F', size: 2 },
];

export const BEST_KEY = 'liga-senja-best';
