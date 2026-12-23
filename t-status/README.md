# T Status

Boston MBTA subway status for every line at a glance, with your favorite line pinned to the top. When a line is suspended, shuttling or delayed, it shows where (between which stops) and for how long.

<p>
  <img src="screenshots/demo.gif" width="300" alt="Refreshing a Blue Line delay, then paging through the other alerts">
  <img src="screenshots/home-screen-dark.png" width="300" alt="T Status in dark mode">
</p>

*Recorded in the iOS Simulator with live data ([how](../README.md#about-the-recordings)).*

## Setup: pick your line

Open `widget.js` and change the first setting:

```js
const FAVORITE_LINE = "Blue";
```

Use `"Blue"`, `"Red"`, `"Orange"`, `"Green"` or `"Mattapan"` (case matters). That line leads every size, the Lock Screen and the stop map. The other lines follow below it.

The map for each line:

| Line | Map runs | Note |
| --- | --- | --- |
| Blue | Wonderland to Bowdoin (12 stops) | |
| Red | Alewife to Ashmont (17 stops) | The Braintree branch isn't drawn, but its alerts still show |
| Orange | Forest Hills to Oak Grove (20 stops) | |
| Green | Kenmore to Medford/Tufts (16 stops) | The B, C, D and E branches past Kenmore aren't drawn, but their alerts still show |
| Mattapan | Ashmont to Mattapan (8 stops) | |

<img src="screenshots/large-orange.png" width="320" alt="T Status with Orange as the favorite line">

*With `FAVORITE_LINE = "Orange"`. The other screenshots below use Blue.*

## Features

- **Your line first:** its status leads every size, with a stop map of the line. Stops in a suspended section are drawn as a dashed orange segment. A delay on the whole line marks every stop.
- **All lines:** Blue, Red, Orange, Green (B, C, D, E branches) and the Mattapan Trolley, each with its line-color badge.
- **Where and how long:** each alert names the affected stretch ("Orient Hts – Bowdoin") and when it ends ("Thru Sunday").
- **Map from the alert's words:** when an alert lists no stops but names a stretch ("between Airport and Government Center", "from JFK/UMass to Ashmont"), that stretch is drawn on the map. A delay that names no stretch leaves the map as is, and a suspension that names none marks the whole line.
- **Line board:** extra large adds a tile each for Blue, Red, Orange and Green (Down, Delay, Minor, OK).
- **Refresh button** on medium and larger.

### When the location can't be read

The stretch comes from the MBTA's own alert text. If an alert clearly covers only part of a line but its wording doesn't match "between X and Y" or "from X to Y", the widget says **Can't read location** instead of leaving it blank, so you know to check mbta.com for the details. The status (Suspended, Shuttles, Delays) still shows, since it comes from a separate field.

<img src="screenshots/medium-unreadable.png" width="460" alt="T Status showing Can't read location">

### Tested alerts

Besides the sample data, it was checked against today's real Blue Line delay (named stretch, no stops listed) and realistic alerts on the long lines: Orange Line shuttles from Oak Grove to North Station (20-stop map), a Red Line suspension named only in text (JFK/UMass to Ashmont), and an Orange Line suspension worded in a way it can't read.

## Data and refresh

- Source: MBTA V3 API (`api-v3.mbta.com/alerts`), filtered to subway routes and alerts active right now. No API key.
- Refreshes on its own about every 15 minutes (iOS decides the exact timing), or on a tap of refresh.
- Hosts: `api-v3.mbta.com`. No location.

## Every size

| Small | Medium |
| --- | --- |
| <img src="screenshots/small.png" width="220"> | <img src="screenshots/medium.png" width="460"> |

| Large | Extra large |
| --- | --- |
| <img src="screenshots/large.png" width="320"> | <img src="screenshots/extra-large.png" width="320"> |

**Dark mode**

<img src="screenshots/small-dark.png" width="220"> <img src="screenshots/large-dark.png" width="320">

**Lock Screen** (circular, rectangular, inline)

<img src="screenshots/lock-circular.png" width="90"> <img src="screenshots/lock-rectangular.png" width="220"> <img src="screenshots/lock-inline.png" width="320">

**iPad extra wide**

<img src="screenshots/ipad-extra-wide.png" width="700">

Screenshots are rendered previews with sample alerts, not live data.

## Files

- `widget.js`: fetches and parses alerts, renders each size.
- `widget.json`: manifest (hosts, refresh behavior, original request).
