// Sunbeach Kart GP — shared constants: canvas, physics, racers, items.
// Every other module imports from here so tuning lives in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per red/white rumble band
export const DRAW_DIST = 180;        // segments drawn ahead of the camera
export const CAM_HEIGHT = 1050;      // camera height above the road
export const CAM_DEPTH = 0.84;       // camera focal depth (projection factor)
export const ROAD_W = 2100;          // half-width of the road in world units
export const LANES_X = [-0.55, 0.55]; // grid / racing-line lateral slots

export const TOTAL_LAPS = 3;
export const MAX_SPEED = SEG_LEN * 60;        // 12000 u/s ≈ top speed
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKE = -MAX_SPEED * 0.92;
export const COAST = -MAX_SPEED / 6.5;
export const OFFROAD_DECEL = -MAX_SPEED * 0.72;
export const OFFROAD_LIMIT = MAX_SPEED / 4.2;
export const CENTRIFUGAL = 0.31;              // outward push in corners
export const DT = 1 / 60;                     // fixed simulation step

export const ITEM = { NONE: 0, TURBO: 1, BANANA: 2, SHIELD: 3, STAR: 4 };

// Eight racers: body colour, helmet colour, display name, AI skill 0..1.
export const RACERS = [
  { name: 'YOU',    body: '#ff7a1a', helmet: '#ffffff', skill: 0.90 },
  { name: 'RUBY',   body: '#e62e4d', helmet: '#ffd23e', skill: 0.94 },
  { name: 'AZUL',   body: '#2277ee', helmet: '#ffffff', skill: 0.88 },
  { name: 'KIWI',   body: '#37b24d', helmet: '#ffe066', skill: 0.84 },
  { name: 'VIOLET', body: '#8b4fd8', helmet: '#ffd6f5', skill: 0.92 },
  { name: 'LEMON',  body: '#f2c618', helmet: '#2277ee', skill: 0.82 },
  { name: 'CORAL',  body: '#ff6f61', helmet: '#e0fbfc', skill: 0.86 },
  { name: 'TEAL',   body: '#12a5a5', helmet: '#ff7a1a', skill: 0.80 },
];

export const ITEM_NAMES = { 1: 'TURBO', 2: 'BANANA', 3: 'SHIELD', 4: 'STAR' };
