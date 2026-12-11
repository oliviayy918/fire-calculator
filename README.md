# FIRE calculator

A free FIRE (financial independence, retire early) calculator that runs entirely in your browser. Nothing you type leaves your device; your plans are saved in your browser's local storage.

Play with savings, investment return, fees, inflation, a retirement city (26 presets or your own numbers), lifestyle level, healthcare tier, taxes, Social Security, home sale and one-off costs. See your savings goal, a safe retirement age from a 1,000-run market simulation, a best-case earliest age if every year earns the average return, your odds at your goal age, and up to three plans side by side. A short tour on the first visit explains the three tabs.

## Use it

Open `index.html` in any browser, or host this folder on any free static host such as GitHub Pages. No build step and no server.

## Files

- `index.html`: layout and styles
- `app.js`: form, scenarios, charts
- `engine.js`: the math (today's dollars, fixed rule and Monte Carlo)
- `cities.js`: city presets with their sources

## Sources

City living costs come from livingcost.org (pages updated June 21, 2026), local inflation from the IMF World Economic Outlook (October 2026, projection for 2031), and some healthcare figures from KFF, Pacific Prime and national health insurers. The full list is under Sources on the Results page. Many healthcare figures are estimates.

Estimates for learning and planning, not financial advice.
