# Game Day

A sports scoreboard in the style of Apple Sports. One tab per sport with every game by start time, with your teams pinned to the top.

I built this because I only have a limited amount of time to watch sports in the evenings. Game Day shows what's on, what channel it's on, which games have my fantasy players and which ones look like the best watch, so I can pick a game in a few seconds.

<p>
  <img src="screenshots/demo.gif" width="300" alt="Paging through tonight's NBA games, then stepping day by day through the NFL's week">
  <img src="screenshots/home-screen-dark.png" width="300" alt="Game Day in dark mode">
</p>

*Recorded in the iOS Simulator with live data ([how](../README.md#about-the-recordings)).*

## Setup

Everything you need to change is at the top of `widget.js`:

```js
// Your favorite team in each league, by its ESPN abbreviation. Use null for no favorite.
const FAVORITES = { nfl: "PIT", nhl: "BOS", nba: "BOS", mlb: "NYY" };

// MLB has no games in its off season, so its tab is greyed out. Set to true when the season starts.
const MLB_IN_SEASON = false;
```

- **Favorites** use ESPN's team abbreviations (for example `NE`, `TB`, `NYR`, `LAL`, `GS`). They're the same letters the widget shows on each row. A favorite leads its sport's list, is bold in the large sizes, is pinned to the top of the small widget, and is what the Lock Screen widgets show.
- **Fantasy players** are the `FANTASY` list further down in `widget.js` (see [Sleeper fantasy players](#sleeper-fantasy-players)). Replace it with your own roster, or empty it (`const FANTASY = [];`) to turn the feature off.

## Features

- **Sport tabs:** NFL, NHL, NBA, NCAAF (top 25), NCAAB (top 25), then MLB.
- **Your teams first:** each sport's list starts with your favorite team's game, then the rest by start time.
- **Day arrows:** step through each day's games, from 3 days back to 7 days ahead.
- **Status column:** start time, live period and clock, or final score. Live games are marked in red.
- **Where to watch:** the national channel first, then the home team's local channel.
- **Big-game flame:** a flame on games worth watching. See [How the flame is scored](#how-the-flame-is-scored).
- **Sleeper fantasy players:** NFL rows show which of your fantasy players are in that game.

### Small and Lock Screen: your teams pinned

The small widget pins each favorite team's game today, or its next game if it isn't playing today, at the top (soonest first). Each pinned row says the league ("NHL") and, for a game on another day, the weekday ("NFL Sun"). Today's games for the selected sport follow on the next pages, with the channel under the start time of each upcoming game. The round button switches sports.

The Lock Screen widgets show only your teams' next game.

## Sleeper fantasy players

On NFL games, any team with one of your fantasy players shows the player's last name in place of the team nickname ("● Watson +1" means Watson and 1 more). The color tells you which league they're from, and a bar of that color runs down the side of the game.

Widgets can't reach the Sleeper API, so the rosters are a snapshot stored in the code. Each entry is `[league, last name, NFL team, starter]`:

```js
const LEAGUES = [{ name: "League 1", color: ... }, { name: "League 2", color: ... }];
const FANTASY = [
  [0, "Allen", "BUF", 1],   // league 1, starter
  [1, "Vaki", "DET", 0],    // league 2, bench
  ...
];
```

> **Rosters need to be updated by hand.** The snapshot doesn't change on its own, so trades, waiver pickups and drops won't show until you edit the `FANTASY` list.

## How the flame is scored

Each game earns points, and the flame shows from 1 point up. It grows a little and runs from pale yellow (1 point) to deep red (7 or more) as the score goes up.

| Points | When |
| --- | --- |
| +2 | National TV: ESPN, ESPN2, ABC, TNT, truTV, TBS, NBC, FOX, CBS, NFL Network, Prime Video, NBA TV, NHL Network or Peacock |
| +2 | A rivalry from the `RIVALS` list in `widget.js` (Steelers–Ravens, Bruins–Canadiens, Celtics–Lakers and others). Add your own. |
| +1 | The home team has a winning record |
| +1 | The away team has a winning record |
| +1 | Both teams are winning .600 or more of their games |
| +2 | Close late, while it's live: NFL 4th quarter within 8 points, NHL 3rd period within 1 goal, NBA 4th quarter within 6 points |

**College** works differently: a game between 2 top 25 teams gets 3 points, and every other game gets none.

These rules are my own judgment of what makes a game worth watching, not an official rating.

## Data and refresh

- Source: ESPN's public scoreboard and team schedule endpoints (`site.api.espn.com`), with league logos from `a.espncdn.com`. No API key.
- Loads every league's games, plus each favorite's next game, once each morning (the sports day turns over at 5 AM ET). Live scores come when refresh, a tab or an arrow is tapped.
- Each request times out after 6 seconds, so a slow ESPN can't freeze the widget.

## Disclaimers

- **ESPN's API is unofficial.** These endpoints are free and public but undocumented and not supported by ESPN. They can change, slow down or stop working without notice, which would break the widget until the code is updated.
- **Fantasy rosters are a snapshot** and need to be updated by hand (see above).
- **MLB is off by default.** It's the offseason, so the MLB tab is greyed out and its games aren't loaded. Set `MLB_IN_SEASON = true` when the season starts.

## Every size

| Small (your teams pinned) | Medium |
| --- | --- |
| <img src="screenshots/small.png" width="220"> | <img src="screenshots/medium.png" width="460"> |

| Large | Extra large |
| --- | --- |
| <img src="screenshots/large.png" width="320"> | <img src="screenshots/extra-large.png" width="320"> |

**Other sports** (NHL, NBA, NCAAB top 25)

<img src="screenshots/medium-nhl.png" width="460">
<img src="screenshots/medium-nba.png" width="460">
<img src="screenshots/medium-cbb.png" width="460">

<img src="screenshots/large-nhl.png" width="260"> <img src="screenshots/large-nba.png" width="260"> <img src="screenshots/large-cbb.png" width="260">

**Dark mode**

<img src="screenshots/small-dark.png" width="220"> <img src="screenshots/large-dark.png" width="320">

**Lock Screen** (circular, rectangular, inline: your teams only)

<img src="screenshots/lock-circular.png" width="90"> <img src="screenshots/lock-rectangular.png" width="220"> <img src="screenshots/lock-inline.png" width="320">

**iPad extra wide**

<img src="screenshots/ipad-extra-wide.png" width="700">

Screenshots are rendered previews with a sample slate of games, not live data.

## Files

- `widget.js`: setup, ESPN fetching, game parsing, flame scoring, fantasy rosters, render for each size.
- `widget.json`: manifest (hosts, refresh behavior, original request).
