# SILVER FRONTIER — Playable Browser FPS Starter

A mobile- and desktop-friendly first-person shooter prototype built with Three.js.

## Run / publish
The game loads Three.js as an ES module from jsDelivr, so it must be served over HTTPS or a local web server (opening index.html directly as a file will not work).

To publish with GitHub Pages: open repository Settings → Pages → Build and deployment → Deploy from a branch → select `main` and `/(root)` → Save. After deployment completes, open https://silver013m.github.io/Silver-frontier/.

## Controls
- Desktop: WASD to move, mouse to look, click to lock pointer and fire, R to reload.
- Touch: left virtual joystick to move, drag the right side to look, FIRE and RELOAD buttons.

## Current prototype
- Procedural desert combat zone and simple first-person weapon.
- Five approaching hostile units.
- Health, ammo, hit feedback, kill counter, win/fail overlays.
- Touch controls and responsive HUD.

This is an early playable foundation, not a finished AAA game. Geometry, enemy behavior, animations, audio, mission depth and visual assets still need substantial development. Three.js and the display font are loaded from external CDNs, so internet access is required.

## Weapon asset credits
- Assault Rifle, Submachine Gun, Sniper Rifle and Pump Shotgun models by vinish.dev: https://vinish.dev/free-3d-models/weapons/ — Creative Commons Attribution 4.0 (CC BY 4.0). Models load as GLB assets at runtime; if the source is unavailable, the built-in weapon models remain as fallbacks.

## Weapon asset credits
- Assault Rifle, Submachine Gun, Sniper Rifle and Pump Shotgun models by vinish.dev (https://vinish.dev/free-3d-models/weapons/), CC BY 4.0. Runtime loading retains the built-in weapon until a valid GLB mesh has loaded.
