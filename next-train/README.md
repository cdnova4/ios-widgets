# Next Train

Live MBTA arrival times for Boston's T. Shows your home station when you're near it, and switches to the nearest subway station when you're anywhere else.

<p>
  <img src="screenshots/demo.gif" width="300" alt="A live countdown at Park Street, then the widget switches to Harvard when the location changes and refresh is tapped">
  <img src="screenshots/home-screen-dark.png" width="300" alt="Next Train in dark mode">
</p>

*Recorded in the iOS Simulator with live data ([how](../README.md#about-the-recordings)).*

In the clip, the phone starts at Park Street (the home station). Its location then moves to Harvard Square, and a tap on refresh switches the widget to Harvard.

## Features

- **Home or nearest:** on refresh, it checks your location. Within about 900 m of your home station it shows that station. Otherwise it looks up the closest subway station.
- **Away from the T:** if no subway station is within about 1.4 miles (out in the suburbs, say), it shows your home station's trains and says **No T near you** (**Far from T · Home** on medium). If location is off or denied, it says **Location off** and shows your home station.
- **Countdown:** the next train's countdown runs live on the phone between refreshes, with no network calls.
- **Every direction:** one row per line and direction with its next arrival and the ones after it ("Then 7:51 · 7:59 · 8:08"). Trains drop off as they arrive.
- **Station alert:** large sizes flag any MBTA alert posted for that station. Extra large shows the full alert text.
- Cancelled and skipped trips are filtered out.

## Setup

Set `HOME` at the top of `widget.js` to your own station. It ships with Park Street as an example. You need the station's parent stop id (it starts with `place-`), its name, and its coordinates, all listed by the MBTA's `/stops` endpoint:

```
https://api-v3.mbta.com/stops?filter[route_type]=0,1&filter[location_type]=1
```

## Data and refresh

- Source: MBTA V3 API (`api-v3.mbta.com`): `/stops` (nearest station), `/predictions` (live arrivals) and `/alerts`. No API key.
- **Tap-only refresh:** it never fetches on its own. Data and location are only read when refresh is tapped.
- **Location privacy:** location is never stored, only the chosen station. Near home, coordinates never leave the phone. Elsewhere, they're rounded to about 100 m before going to the MBTA. If location is off or denied, it falls back to the home station.
- Hosts: `api-v3.mbta.com`, `www.mbta.com` (row links open the station page).

## Every size

| Small | Medium |
| --- | --- |
| <img src="screenshots/small.png" width="220"> | <img src="screenshots/medium.png" width="460"> |

| Large | Extra large |
| --- | --- |
| <img src="screenshots/large.png" width="320"> | <img src="screenshots/extra-large.png" width="320"> |

**Before the first refresh**

<img src="screenshots/large-empty.png" width="320">

**Lock Screen** (circular, rectangular, inline)

<img src="screenshots/lock-circular.png" width="90"> <img src="screenshots/lock-rectangular.png" width="220"> <img src="screenshots/lock-inline.png" width="320">

**iPad extra wide**

<img src="screenshots/ipad-extra-wide.png" width="700">

Screenshots are rendered previews with sample arrivals at Downtown Crossing, not live data.

## Files

- `widget.js`: location check, station lookup, predictions, render for each size.
- `widget.json`: manifest (hosts, location use, refresh behavior, original request).
