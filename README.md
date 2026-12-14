# #42 Game Engine Lab — Advanced

A small but real **game engine** in one page — entity-component system, fixed/variable game loop, physics, particles, input — with a playable catch game built entirely on top of it, plus an entity inspector and live performance stats.

## Features

- **Entity-Component System (ECS)** — entities are ids with a component bag (`transform`, `velocity`, `sprite`, `physics`, `collider`, `particle`, `tag`, …). `world.create / destroy / get / query(...componentNames)`; systems operate on queries, never on hardcoded objects. The paddle, orbs, balls and particles are all just entities.
- **Game loop, two modes**
  - *Fixed timestep* (default): physics always steps at exactly 60 Hz through an accumulator, with a backlog guard so a slow frame cannot cause a spiral of death. Deterministic physics regardless of display refresh rate.
  - *Variable timestep*: one step per rendered frame using the raw frame `dt` (clamped). Switch live and compare.
- **Physics** — gravity (adjustable 0–2000 px/s², per-entity `gravityScale`), velocity integration, wall/floor bounce with per-entity restitution (`bounce`), and **AABB collision** between solid bodies with overlap resolution on the smaller penetration axis and velocity exchange.
- **Particle system** — burst emitter with random direction/speed, gravity, age/lifetime and automatic cleanup; used on catches, game over, and via the manual burst button.
- **Input** — mouse move and touch drag steer the paddle (smooth follow), arrow keys / A / D move it directly, Space pauses.
- **Playable game on the engine** — catch falling orbs with the paddle: normal orb +10, gold orb +50, miss one and lose a life (3 lives), game over screen, best score persisted in `localStorage`. Orb spawn interval is adjustable.
- **Spawn controls** — spawn 1–50 bouncing physics balls (validated input with a clear error outside that range), manual particle burst.
- **Entity inspector** — live entity list; select any entity to see its full component JSON, delete it (the paddle is protected with an explanation instead of breaking the game).
- **Performance stats** — FPS and frame time (exponential moving averages), live entity count, total physics steps.
- **Pause / single-step / reset** — pause freezes simulation, Step advances exactly one fixed frame while paused (watch physics in slow motion), Reset rebuilds the scene.

## Architecture

One self-contained `index.html` (inline CSS/JS, Canvas 2D, no CDN/external assets, works from `file://` offline).

```
requestAnimationFrame -> accumulator -> step(dt): Input -> Spawner -> Physics -> Particles
                                                              |
                                                              +-> Render (Canvas)
```

- Systems are plain functions over ECS queries: `inputSystem`, `spawnerSystem`, `physicsSystem` (gravity, integrate, bounds, AABB pairs, catch/miss rules), `particleSystem`.
- Game rules (score, lives, catching) live in the physics pass as tag checks — the engine itself knows nothing about "orbs".
- `window.GameEngineLab` exposes `world`, `step`, `spawnOrbAt`, `spawnBall`, `burst`, `aabbOverlap`, `game` etc. so the engine can be driven and tested headlessly.

## How to run

Open `index.html` in any browser. Move the mouse (or use the Left/Right arrow keys) to catch orbs. Try: spawn 30 balls and watch FPS/entity count, switch the loop to variable, drop gravity to 0, pause and single-step through a collision, inspect a particle entity mid-burst.

## Tech

Vanilla HTML/CSS/JavaScript + Canvas 2D. No frameworks, no build step, no network calls. Best score and engine settings persist in `localStorage` under `tousi042.*` keys.

## Honest limits

- Physics is deliberately simple: AABB (box) collision only — circles are drawn round but collide as their bounding boxes; no rotation, friction, joints, or continuous collision detection, so a very fast body can tunnel through a thin one at low frame rates.
- Collision response exchanges velocities with a fixed damping factor; it is not a momentum/mass solver.
- Rendering is Canvas 2D immediate mode with a fixed 800×500 world scaled by CSS — no sprite sheets, camera, or WebGL.
- The fixed loop does not interpolate render positions between physics steps, so at refresh rates that are not multiples of 60 Hz motion can look slightly uneven (the classic fixed-timestep trade-off).
- Entity list in the inspector shows the first 80 entities to keep the DOM light during big particle bursts.

Built by MITHAIGHAR TOUFIQ
