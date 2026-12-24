# iOS Widgets

Three Home Screen and Lock Screen widgets for iPhone and iPad: what game to watch, when the next train comes, and whether the T is running. Each one is a single JavaScript file that pulls from a free public API and renders as a native widget through the Claude app.

| [Game Day](game-day/) | [Next Train](next-train/) | [T Status](t-status/) |
| :---: | :---: | :---: |
| <img src="game-day/screenshots/demo.gif" width="260" alt="Game Day: paging through tonight's NBA games, then stepping through the week's NFL games"> | <img src="next-train/screenshots/demo.gif" width="260" alt="Next Train: a live countdown at Park Street, then switching to Harvard when the location changes"> | <img src="t-status/screenshots/demo.gif" width="260" alt="T Status: refreshing a Blue Line delay and paging through the other alerts"> |
| Every game, my teams and fantasy players first | Live countdown at the nearest station | Every subway line, and what's down |

*Recorded in the iOS Simulator with live ESPN and MBTA data. [How these were made](#about-the-recordings).*

## Why I built these

**The T.** I never found an app that made it easy to check the status of the T and see when my next train was coming, right from my Home Screen. T Status and Next Train are the alternatives I built for myself: one glance tells me if my line is running, where any outage is, and how many minutes until the next train.

**Game Day.** I only have a limited amount of time to watch sports in the evenings, and I kept struggling to figure out which game was worth it: the most entertaining one, the one with the most players from my fantasy team, or the one my favorite team was playing. Game Day puts every game, what channel it's on, my fantasy players and a "big game" flame in one place, so I can decide what to watch in a few seconds.

| Widget | What it does | Data source |
| --- | --- | --- |
| [T Status](t-status/) | **Boston (MBTA)** subway status for every line, with your favorite line pinned first (Blue by default) and a stop map of any outage | MBTA V3 API |
| [Next Train](next-train/) | **Boston (MBTA)** live arrivals at a home station you set, or at the nearest T station when you're away from it | MBTA V3 API + location |
| [Game Day](game-day/) | NFL, NHL, NBA, NCAAF and NCAAB games with your teams first, TV channels, big-game flames and my **Sleeper fantasy players** tagged on each NFL game. The small size pins your favorite teams to the top. | ESPN public API (unofficial) + Sleeper roster snapshot |

**Dark mode**

<p>
  <img src="game-day/screenshots/home-screen-dark.png" width="32%" alt="Game Day and Next Train in dark mode">
  <img src="next-train/screenshots/home-screen-dark.png" width="32%" alt="Next Train, with small T Status and Game Day widgets, in dark mode">
  <img src="t-status/screenshots/home-screen-dark.png" width="32%" alt="T Status in dark mode">
</p>

## Boston only

T Status and Next Train use the MBTA's data, so they only cover Boston's T (Red, Orange, Blue and Green Lines and the Mattapan Trolley). Game Day works anywhere.

## Game Day and Sleeper

On NFL games, Game Day shows which of my fantasy players are playing in that game, color-coded by Sleeper league, with a colored bar down the side of any game that has one of my players. Widgets can't reach the Sleeper API directly, so the rosters from both leagues are a snapshot stored in `game-day/widget.js` (the `FANTASY` list). To use it with your own team, replace that list with your players.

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
├── game-day/
│   └── ...
└── demo/            # simulator app that recorded the clips
    ├── record.sh
    └── WidgetDemo.xcodeproj
```

## About the recordings

The GIFs and Home Screen screenshots are real WidgetKit widgets running this repo's `widget.js` files in the iOS Simulator, with live data. The gray dots mark taps.

They don't run inside the Claude app, because the simulator can't install App Store apps. Instead, [`demo/`](demo/) has a small app that stands in for Claude's widget runtime, so spacing and small details can differ a little from the real thing. Its widgets are labeled "Widget Demo".

The size galleries in each widget's README are rendered previews from the widget layout checker, using sample data.

## License

[MIT](LICENSE). The Phosphor icons in `demo/` have their own [MIT license](demo/PHOSPHOR-LICENSE).
