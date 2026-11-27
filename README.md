## Features
- Three difficulty levels: Easy (6 pairs), Medium (8 pairs), Hard (12 pairs)
- Three card themes: Code (programming languages), Symbols and Emoji
- 3D card flip animation, shake on a wrong pair and a pop on a match
- Cards are generated and shuffled by JavaScript, so every game is different
- Move counter and timer (starts on the first flip)
- Best score per level (fewer moves wins, a faster time breaks a tie)
- 1 to 3 star rating, confetti and sound effects, with a mute button
- Light and dark mode
- Level, theme, mode and sound settings are remembered (localStorage)
- Win popup with Play Again and Exit options
- Responsive design for phones and desktops

## Key Concepts and Algorithms
- **Fisher-Yates shuffle:** swaps each card with a random earlier one, so every order is equally likely.
- **Data-driven design:** card themes are plain data (arrays of objects), so adding a theme needs no new logic.
- **Game state object:** all changing values live in one `state` object.
- **Board lock:** the `lock` flag stops a third card being flipped while two are being compared.
- **Event-driven design:** every action (flip, restart, level, theme, mode, sound) is an event listener.
- **Timers:** `setInterval` runs the clock and `setTimeout` delays the flip-back and the win popup. Both are cleared on restart.
- **Persistence:** scores and settings are saved with `localStorage` inside try/catch, so the game still works if storage is blocked or corrupted.
- **Theming with CSS variables:** dark mode only swaps variable values on the root element.
- **Scoring:** stars depend on moves compared with the number of pairs.
- **Sound without files:** tones come from the Web Audio API oscillator.