// Game-feel tunables: movement, combat juice and camera, in one place.
//
// Units: gameplay runs at a fixed 60 Hz in world units (16 units = 1 tile).
// Velocities are units per frame, accelerations units per frame per frame.
// Each comment gives the same number in units/s (= screen px/s at 1x) and tiles.
// Reference feel: Celeste (fast start, near-instant stop, half gravity at the
// apex while jump is held, variable jump height, coyote time, jump buffering,
// corner correction). tests/feel.test.ts guards the jump numbers the maps need.

// ---------------- running ----------------

/** Top run speed: 114 u/s = 7.1 tiles/s. */
export const RUN_MAX = 1.9;
/** Ground acceleration: 0 to top speed in 6 frames (1140 u/s²). */
export const RUN_ACCEL = 0.32;
/** Ground deceleration with no input (or turning): top speed to 0 in 3 frames. */
export const RUN_DECEL = 0.64;
/** Air control multiplier on accel/decel (Celeste uses 0.65). */
export const AIR_MULT = 0.65;
/** Turning around in the air: fast, so reversing mid-jump feels responsive (top speed flips in ~8 frames). */
export const AIR_TURN = 0.5;
/** Ice: slow to get going (38 frames) and very slow to stop (95 frames). Level mechanic. */
export const ICE_ACCEL = 0.05;
export const ICE_DECEL = 0.02;
/** Above top speed (knockback, lunge, grapple release): bleed off at 0.14/frame (500 u/s²) instead of clamping. */
export const OVERSPEED_DECEL = 0.14;

// ---------------- jumping ----------------

/** Jump launch speed: 327 u/s. Holding jump: ~3.2 tiles high. */
export const JUMP_V = 5.45;
/** Double jump (Jingle Boots): 282 u/s, ~2.3 more tiles; ~5.5 tiles total when used at the apex. */
export const DOUBLE_JUMP_V = 4.7;
/** Gravity while rising: 1008 u/s². */
export const GRAVITY_UP = 0.28;
/** Gravity while falling: 1440 u/s² (falls feel weighty, jumps stay floaty at the top). */
export const GRAVITY_FALL = 0.4;
/** Half gravity near the apex (|vy| < 0.6 = 36 u/s) while jump is held: Celeste's hang time. */
export const APEX_THRESHOLD = 0.6;
export const APEX_GRAVITY_MULT = 0.5;
/** Releasing jump while rising multiplies vy by this, once (variable jump height; a tap is ~1.2 tiles). */
export const JUMP_CUT = 0.5;
/** Max fall speed: 276 u/s = 17 tiles/s. */
export const MAX_FALL = 4.6;
/** Holding Down while falling: 336 u/s (fast fall), eased in at fall gravity. */
export const FAST_FALL = 5.6;
/** Frames after walking off a ledge during which a jump still works (100 ms). */
export const COYOTE = 6;
/** Frames a jump press is remembered before landing (100 ms). */
export const JUMP_BUFFER = 6;
/** Spring ('T'): 480 u/s, ~6.9 tiles (same as before the retune) regardless of jump held. */
export const SPRING_V = 8.0;
/** Frames after a spring during which releasing jump does not cut the launch. */
export const SPRING_NO_CUT = 40;
/** Jumping off a ladder: 85% of a normal jump. */
export const LADDER_JUMP_MULT = 0.85;
/** Ladder climb speed: 84 u/s. */
export const CLIMB_V = 1.4;

// ---------------- wind / steam lifts ('w') ----------------

/** Upward push per frame inside a lift (on top of gravity): net ~-0.45/frame. */
export const LIFT_ACCEL = 0.75;
/** Max rise speed inside a lift: 204 u/s. */
export const LIFT_MAX_RISE = 3.4;

// ---------------- corner correction ----------------

/** Head clips a ceiling corner by up to this many units: slide around it instead of bonking. */
export const CORNER_CEILING = 4;
/** Feet miss a ledge top by up to this many units while rising or near the apex: pop up onto it. */
export const CORNER_LEDGE = 3;
/** Ledge pop only while vy is below this (rising, or just past the apex). */
export const CORNER_LEDGE_MAX_VY = 0.8;

// ---------------- stomp ----------------

/** Bounce off an enemy with jump held: ~4 tiles. */
export const STOMP_BOUNCE_HELD = 5.9;
/** Bounce without jump held: ~1.8 tiles. */
export const STOMP_BOUNCE = 4.0;
/** A stomp counts when Pip's feet were within the top quarter of the enemy (at least this many units). */
export const STOMP_MIN_DEPTH = 5;
/** After a stomp, touching that same enemy can't hurt Pip for this many frames. */
export const STOMP_GRACE = 10;

// ---------------- hammer ----------------

/** Whole swing, including recovery, in frames. A press during the last 5 frames is queued. */
export const SWING_FRAMES = 18;
/** Active (hitting) frames at the start of the swing: no wind-up. */
export const SWING_ACTIVE = 6;
export const SWING_QUEUE = 5;
/** Forward lunge on the ground when swinging: at least 1.0/frame (60 u/s) for 4 frames (~4 units). */
export const SWING_LUNGE = 1.0;
export const SWING_LUNGE_FRAMES = 4;
/** Reach in front of Pip, in units (swatter upgrade reaches further). */
export const HAMMER_REACH = 14;
export const SWATTER_REACH = 19;

// ---------------- player hurt ----------------

/** A small nudge away from the source (~half a tile), not a launch. Play-test: knockback felt too brutal. */
export const HURT_KNOCK_VX = 0.9;
export const HURT_KNOCK_VY = -1.2;
/** Frames of reduced control after a hit (very short so Pip stays in your hands). */
export const HURT_STUN = 6;
/** Control multiplier during the stun. */
export const HURT_CONTROL = 0.5;
/** Invulnerability after a hit (1 s), shown as a flicker. */
export const HURT_IFRAMES = 60;
/** Red vignette: held through the hurt hit-stop, then fades over this many frames. */
export const HURT_FLASH = 3;
export const HURT_SHAKE = 8;

/** Screen shake on or off. Off by request after play-testing; game.shake values are ignored while false. */
export const SCREEN_SHAKE = false;

// ---------------- hit-stop (frames the whole game freezes) ----------------

export const HITSTOP_HAMMER = 4;
export const HITSTOP_STOMP = 3;
export const HITSTOP_OTHER = 2;
/** A hammer touching something that shrugs it off (shell, fur, shield). */
export const HITSTOP_CLANG = 2;
export const HITSTOP_KILL = 5;
export const HITSTOP_HURT = 4;
export const HITSTOP_BOSS_HIT = 5;
export const HITSTOP_BOSS_KILL = 30;

// ---------------- enemy hit reaction ----------------

/** White flash frames on a hit. */
export const ENEMY_FLASH = 5;
/** Knockback speed away from Pip, decays by ENEMY_KNOCK_DECAY per frame (~10 units total). */
export const ENEMY_KNOCK = 2.2;
export const ENEMY_KNOCK_DECAY = 0.78;
/** Hit squash: scale x up / y down by this much, easing back over ~8 frames. */
export const ENEMY_SQUASH = 0.28;

// ---------------- squash & stretch, dust ----------------

/** Sprite scale on jump (narrow and tall) and landing (wide and short); eases back at SQUASH_RETURN per frame. */
export const STRETCH_JUMP = { x: 0.8, y: 1.22 };
export const STRETCH_DOUBLE = { x: 0.85, y: 1.16 };
export const SQUASH_LAND_MAX = 0.3;
export const SQUASH_RETURN = 0.035;
/** Landing faster than this makes a dust puff (and a squash scaled by speed). */
export const LAND_DUST_VY = 1.6;
/** Falls longer than this (units, 6 tiles) shake the screen a little on landing. */
export const BIG_FALL = 96;
export const BIG_FALL_SHAKE = 5;

// ---------------- camera ----------------

/** Look-ahead in the facing direction (units), eased so turning never snaps. */
export const CAM_LOOK_AHEAD = 28;
/** How fast the look-ahead slides (units/frame). */
export const CAM_LOOK_SPEED = 0.9;
/** Camera follow smoothing per frame. */
export const CAM_LERP_X = 0.12;
export const CAM_LERP_Y = 0.09;
/** Vertical dead zone while airborne: Pip can rise this far above / drop this far below the focus before it moves. */
export const CAM_DEAD_UP = 56;
export const CAM_DEAD_DOWN = 12;
/** Keep Pip at least this far from the top/bottom edge, whatever the smoothing. */
export const CAM_EDGE_MARGIN = 36;
/** Pip sits a little below centre so you see more of what's above. */
export const CAM_OFFSET_Y = -8;
