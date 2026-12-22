# iOS Widgets

My Home Screen and Lock Screen widgets for iPhone and iPad, built with Claude's widget runtime. Each widget is a single JavaScript file that pulls from a free public API and renders native SwiftUI views through the Claude app.

## Why I built these

**The T.** I never found an app that made it easy to check the status of the T and see when my next train was coming, right from my Home Screen. T Status and Next Train are the alternatives I built for myself: one glance tells me if my line is running, where any outage is, and how many minutes until the next train.

**Game Day.** I only have a limited amount of time to watch sports in the evenings, and I kept struggling to figure out which game was worth it: the most entertaining one, the one with the most players from my fantasy team, or the one my favorite team was playing. Game Day puts every game, what channel it's on, my fantasy players and a "big game" flame in one place, so I can decide what to watch in a few seconds.

| Widget | What it does | Data source |
| --- | --- | --- |
| [T Status](t-status/) | **Boston (MBTA)** subway status for every line, with your favorite line pinned first (Blue by default) and a stop map of any outage | MBTA V3 API |
| [Next Train](next-train/) | **Boston (MBTA)** live arrivals at a home station you set, or at the nearest T station when you're away from it | MBTA V3 API + location |
| [Game Day](game-day/) | NFL, NHL, NBA, NCAAF and NCAAB games with your teams first, TV channels, big-game flames and my **Sleeper fantasy players** tagged on each NFL game. The small size pins your favorite teams to the top. | ESPN public API (unofficial) + Sleeper roster snapshot |

<p>
  <img src="t-status/screenshots/medium.png" width="32%" alt="T Status, medium size">
  <img src="next-train/screenshots/medium.png" width="32%" alt="Next Train, medium size">
  <img src="game-day/screenshots/medium.png" width="32%" alt="Game Day, medium size">
</p>

## Boston only

T Status and Next Train use the MBTA's data, so they only cover Boston's T (Red, Orange, Blue and Green Lines and the Mattapan Trolley). Game Day works anywhere.

## Game Day and Sleeper

On NFL games, Game Day shows which of my fantasy players are playing in that game, color-coded by Sleeper league, with a colored bar down the side of any game that has one of my players. Widgets can't reach the Sleeper API directly, so the rosters from both leagues are a snapshot stored in `game-day/widget.js` (the `FANTASY` list). To use it with your own team, replace that list with your players.

<p>
  <img src="game-day/screenshots/large.png" width="32%" alt="Game Day NFL view with fantasy players">
  <img src="game-day/screenshots/large-nhl.png" width="32%" alt="Game Day NHL view">
  <img src="game-day/screenshots/large-cbb.png" width="32%" alt="Game Day college basketball view">
</p>

## Setup at a glance

Each widget has its settings at the top of its `widget.js`:

- **T Status:** `FAVORITE_LINE`, the line pinned to the top.
- **Next Train:** `HOME`, your home station.
- **Game Day:** `FAVORITES` (your team in each league), `MLB_IN_SEASON`, and the `FANTASY` roster list.

## How these work

Each widget runs inside the Claude iOS app (iOS 26.4 or later), which executes `widget.js` in JavaScriptCore and draws the result as a native WidgetKit widget.

- `widget.js`: the whole widget. `load()` fetches data, `render()` returns a tree of layout nodes (`VStack`, `HStack`, `Text`, `List`...) for each size, and `actions` handle button taps.
- `widget.json`: the manifest. Its name, the original request, the look, which hosts it may reach, whether it uses location, and how it stays fresh.

None of them use an API key or Claude tokens. They only call free public endpoints.

## Sizes

Every widget supports small, medium, large and extra large on the Home Screen, extra wide on iPad, and the circular, rectangular and inline Lock Screen slots. Each widget's README has a screenshot of every size.

## Repo layout

```
ios-widgets/
├── README.md
├── t-status/
│   ├── README.md
│   ├── widget.js
│   ├── widget.json
│   └── screenshots/
├── next-train/
│   └── ...
└── game-day/
    └── ...
```

## About the screenshots

The screenshots are rendered previews from the widget layout checker, using sample data, not photos of a real phone. Fonts are a close stand-in for Apple's San Francisco font, so real widgets look a little different.
