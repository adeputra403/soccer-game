// Liga Senja — every tuning number, colour and roster in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes: the clock runs 02:00 down to 00:00. */
export const MATCH_SECONDS = 120;

/** The pitch rectangle and the centre spot. The stands sit outside it. */
export const PITCH = { left: 90, right: 1190, top: 84, bottom: 636, centerX: 640, centerY: 360 };

/** Goal mouths: height of the opening, depth of the net behind the line. */
export const GOAL = { mouth: 150, depth: 26 };

export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 17;
export const KEEPER_RADIUS = 19;

export const PLAYER = {
  /** Top speed of an outfield player, pixels per second. */
  speed: 235,
  keeperSpeed: 255,
  /** Sprint multiplies top speed while Space is held. */
  sprintMult: 1.45,
  /** How fast a player gets up to speed, per second. */
  accel: 1500,
  /** Goalkeeper's lunge speed when diving at a shot. */
  diveSpeed: 460,
  /** Seconds a dive lasts before the keeper recovers. */
  diveTime: 0.55,
  /** Seconds between two tackles by the same player. */
  tackleCooldown: 0.8,
  /** How far a tackle reaches from the tackler. */
  tackleRange: 48,
  /** Seconds of sprint before stamina runs out, and how fast it comes back. */
  staminaMax: 3.5,
  staminaRegen: 1.1,
};

export const BALL = {
  /** Rolling friction: the ball keeps this fraction of speed each second. */
  friction: 0.45,
  /** A ball slower than this is caught and dribbled instead of bouncing off. */
  trapSpeed: 430,
  /** Wall bounce keeps this much speed. */
  wallBounce: 0.55,
  /** How far ahead of its owner the ball sits while dribbling. */
  dribbleGap: 24,
};

export const KICK = {
  /** Weakest kick (a tap pass) and strongest (a held charge), px per second. */
  minPower: 430,
  maxPower: 1080,
  /** Seconds of holding the mouse to reach full power. */
  chargeTime: 0.9,
  /** After kicking, the kicker ignores the ball this long (it just left his foot). */
  graceTime: 0.25,
};

export const AI = {
  /** Opponents shoot when this close to the goal they attack, in pixels. */
  shootRange: 340,
  /** Aim error of a shot, in pixels either side of the chosen corner. */
  shootError: 55,
  /** A pass goes to a teammate this open, in pixels of separation. */
  passOpen: 90,
  /** Seconds a goal celebration lasts before the next kickoff. */
  celebrateTime: 2.5,
  /** Seconds the kickoff banner shows before play opens. */
  kickoffTime: 1.2,
};

export const HOME = {
  key: 'home',
  name: 'Elang Senja',
  short: 'SENJA',
  color: '#FFC107',
  numColor: '#151515',
  keeperColor: '#E53935',
  /** Home attacks to the right (+x). */
  attack: 1,
};

export const AWAY = {
  key: 'away',
  name: 'Badak Biru',
  short: 'BADAK',
  color: '#1565C0',
  numColor: '#FFFFFF',
  keeperColor: '#FB8C00',
  /** Away attacks to the left (-x). */
  attack: -1,
};

/**
 * Each squad: number, name, role, shoe colour, headband colour and body size.
 * The keeper (number 1) wears the team's second colour so he reads at a glance.
 * Names are the birds and rhinos of the two sides, five each.
 */
export const ROSTER_HOME = [
  { num: 1, name: 'Rajawali', role: 'KIPER', shoe: '#7B1FA2', headband: '#E53935', size: 1.12 },
  { num: 2, name: 'Garuda', role: 'BEK', shoe: '#FFFFFF', headband: '#FF7043', size: 1.08 },
  { num: 3, name: 'Camar', role: 'BEK', shoe: '#212121', headband: '#26A69A', size: 1.0 },
  { num: 4, name: 'Alap-alap', role: 'GELANDANG', shoe: '#D32F2F', headband: '#FFFFFF', size: 0.98 },
  { num: 5, name: 'Bondol', role: 'STRIKER', shoe: '#1565C0', headband: '#FFD54F', size: 1.1 },
];

export const ROSTER_AWAY = [
  { num: 1, name: 'Tanduk', role: 'KIPER', shoe: '#4E342E', headband: '#FB8C00', size: 1.14 },
  { num: 2, name: 'Baja', role: 'BEK', shoe: '#FFFFFF', headband: '#FFCA28', size: 1.1 },
  { num: 3, name: 'Cula', role: 'BEK', shoe: '#212121', headband: '#AB47BC', size: 1.02 },
  { num: 4, name: 'Gempur', role: 'GELANDANG', shoe: '#E53935', headband: '#FFFFFF', size: 0.98 },
  { num: 5, name: 'Tangguh', role: 'STRIKER', shoe: '#FFC107', headband: '#26A69A', size: 1.12 },
];

/** Home base spots (kickoff formation); away mirrors them across the centre. */
export const FORMATION_HOME = [
  { x: 148, y: 360 },
  { x: 350, y: 225 },
  { x: 350, y: 495 },
  { x: 540, y: 360 },
  { x: 608, y: 360 },
];

export const PALETTE = {
  backdrop: '#0D1B2A',
  grassA: '#2E7D32',
  grassB: '#388E3C',
  line: '#FFFFFF',
  stand: '#1B2A3A',
  crowdDot: ['#FFD54F', '#FF8A65', '#4FC3F7', '#F06292', '#AED581', '#FFF176'],
  ball: '#FFFFFF',
  ballShade: '#9E9E9E',
  scoreboard: '#0D1B2A',
  scoreboardEdge: '#FFC107',
  text: '#FFFFFF',
  muted: '#B0BEC5',
  gold: '#FFC107',
  red: '#E53935',
  green: '#43A047',
  panel: '#10233A',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Crowd dots drawn along the top and bottom stands. */
export const CROWD_COUNT = 220;
