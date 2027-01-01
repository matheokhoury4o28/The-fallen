# The Fallen

A mobile-friendly browser game prototype about a fallen king rebuilding a tiny island.

## Files
- `index.html` — game page and interface
- `style.css` — responsive interface and mobile controls
- `game.js` — canvas graphics, directional player movement and walk-cycle animation, gathering, farming, selling, expansion and local save

## Run
Upload all files into the root of your GitHub repository. Enable GitHub Pages in Settings → Pages, then open the Pages URL.

## Controls
- Mobile: use the on-screen joystick.
- Desktop: WASD or arrow keys.
- Walk close to objects to reveal relevant interaction buttons.
- Use + / − to zoom and ? for help.

## Notes
This prototype draws its graphics in Canvas, so no external image or sprite files are required. Player movement has an articulated procedural walk cycle rather than a separate sprite-sheet animation. Progress is saved in local storage on the current browser/device. Clearing browser site data can erase the save.
