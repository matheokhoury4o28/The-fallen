# The Fallen

A mobile-friendly browser survival and island-building game prototype.

## Files
- `index.html` — game page and HUD
- `style.css` — responsive layout and touch controls
- `game.js` — world graphics, character, movement, work timers, resources, shops, bridges, island purchases and local save

## Islands
1. **Starter island:** trees, farm plot, fishing and the starter trader. Chopped trees disappear and regrow at a random free spot on this island.
2. **Quarry island:** fixed eastern island, reached by bridge; contains stone deposits and a quarry shop. Buy it at the eastern gate for 30 coins.
3. **Wildlife island:** fixed southern island, reached by bridge; contains friendly wildlife that provides hides and meat, plus its own shop. Buy it at the southern gate for 45 coins.

## Controls
- Touch devices: on-screen joystick appears automatically.
- Desktop: WASD or arrow keys.
- Contextual action buttons appear only near objects.
- Work takes time; stay close until the progress bar finishes. Moving away cancels the task.
- Use + / − to zoom and ? for help.

## Run
Open `index.html` in a browser. For GitHub Pages, upload all four files to the repository root and enable Pages in repository Settings.

## Notes
This is a prototype using procedural canvas graphics and animation rather than external sprite sheets. The game saves to local storage in the current browser/device. Browser testing on a range of phones is still recommended.
