# Core Worlds Solo Helper (web)

An unofficial, free helper for playing **Core Worlds** solo against the **Nemesis** add-on. It is the web version of the iPhone app, so you can use it in any browser on a phone, tablet or computer.

**Open it:** https://avesalompistilnicul.github.io/CoreWorldsHelper-Web/

## What it does

- **New Play / Continue Play / Played Games** main menu.
- **Expansions and Challenge Mode:** Galactic Orders, Revolution, Nemesis promo cards; Standard, Advanced or Expert.
- **Step-by-step setup** that adapts to your expansions, with a filter (You / Nemesis / Table).
- **Turn tracker** for all 10 Rounds and 6 phases, including the Action Phase turn loop, your turn options and the Nemesis card guide.
- **Scoring**, final result and a list of played games.
- **Help**: card anatomy, Nemesis cards, how to resolve a Nemesis card, and keywords.
- **Rulebook quotes:** every step has a **?** button. It opens the rulebook PDF at the right page and highlights the exact quote.
- **Check all** button for quick play.
- **Works offline** once opened, and can be installed to the home screen.

Your progress is saved in your browser only (localStorage). Nothing is sent anywhere.

## Running it locally

It is a static site with no build step:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Credits

Core Worlds, the Galactic Orders, Revolution and Nemesis expansions, their rulebooks and artwork belong to their publisher and designer. They are included for reference only, in a free fan-made tool. This project is not affiliated with or endorsed by them.

Libraries and fonts:
- PDF.js (Apache 2.0)
- Lucide icons (ISC)
- Michroma and Cinzel fonts (SIL Open Font License)

Their licences are in `vendor/` and `fonts/`.
