#!/bin/zsh
# Records the README's clips and screenshots in the iOS Simulator.
#   ./record.sh setup          build, make a "Widget Demo" simulator, and put the widgets on its Home Screen
#   ./record.sh clips          record the three GIFs
#   ./record.sh shots          take the dark mode screenshots
# Needs Xcode with an iOS 26 simulator, and ffmpeg (or FFMPEG=/path/to/ffmpeg). Data is live, so each run looks different.
set -eu
cd "${0:A:h}"
FFMPEG=${FFMPEG:-ffmpeg}
WORK=${WORK:-${TMPDIR:-/tmp}/widget-demo}; mkdir -p "$WORK/out"
BUNDLE=com.example.widgetdemo
UDID=$(xcrun simctl list devices available | sed -nE 's/^ *Widget Demo \(([0-9A-F-]+)\).*/\1/p' | head -1)

run() {  # one UI test, without a rebuild
  TEST_RUNNER_SHOTS="$WORK/out" xcodebuild test-without-building -xctestrun "$(ls "$WORK"/dd/Build/Products/*.xctestrun | head -1)" \
    -destination "id=$UDID" -only-testing:"WidgetDemoUITests/DemoTests/$1" 2>&1 | grep -E 'error:|Test Case.*(passed|failed)'
}

setup() {
  [[ -n $UDID ]] || UDID=$(xcrun simctl create "Widget Demo" "iPhone 17 Pro")
  xcrun simctl bootstatus "$UDID" -b >/dev/null
  xcodebuild build-for-testing -project WidgetDemo.xcodeproj -scheme WidgetDemo -destination "id=$UDID" -derivedDataPath "$WORK/dd" -quiet
  xcrun simctl uninstall "$UDID" $BUNDLE || true
  xcrun simctl install "$UDID" "$WORK/dd/Build/Products/Debug-iphonesimulator/WidgetDemo.app"
  xcrun simctl privacy "$UDID" grant location $BUNDLE
  xcrun simctl launch "$UDID" $BUNDLE >/dev/null
  run testPlace
}

clip() {  # test, output GIF
  local out="$WORK/out" mov="$WORK/clip.mov" log="$WORK/rec.log" start n=0
  rm -f "$out"/{ready,go,done,taps}
  run "$1" & local test=$!
  while [[ ! -e "$out/ready" ]]; do sleep 0.1; kill -0 $test; done
  xcrun simctl io "$UDID" recordVideo --codec h264 --force "$mov" 2>"$log" & local rec=$!
  until grep -q 'Recording started' "$log"; do sleep 0.05; done
  start=$(python3 -c 'import time; print(time.time())'); touch "$out/go"
  while [[ ! -e "$out/done" ]] && kill -0 $test 2>/dev/null; do sleep 0.1; done
  kill -INT $rec; wait $rec || true; wait $test
  # A dot where each tap landed (3 pixels to a point).
  local dots="[0:v]fps=12,tpad=stop_mode=clone:stop_duration=6[v0]"
  while read -r from to x y || [[ -n ${from:-} ]]; do
    dots+=";[1:v]null[d$n];[v$n][d$n]overlay=x=$x*3-48:y=$y*3-48:enable='between(t,$from-$start+0.2,$to-$start+0.15)'[v$((n+1))]"; n=$((n+1))
  done < "$out/taps"
  "$FFMPEG" -v error -y -f lavfi -i "color=black:s=96x96,format=rgba,geq=r=90:g=90:b=95:a='if(lte(hypot(X-48,Y-48),46),130,0)'" -frames:v 1 "$WORK/dot.png"
  "$FFMPEG" -v error -y -i "$mov" -i "$WORK/dot.png" \
    -filter_complex "$dots;[v$n]scale=420:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=200:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" \
    -t "$(python3 -c "import time,os; print(os.path.getmtime('$out/done')-$start)")" "$2"
}

clips() {
  clip testNextTrain ../next-train/screenshots/demo.gif
  clip testGameDay ../game-day/screenshots/demo.gif
  clip testTStatus ../t-status/screenshots/demo.gif
}

shots() {
  xcrun simctl status_bar "$UDID" override --cellularBars 4 --batteryState charged --batteryLevel 100
  local mode=dark name
    xcrun simctl ui "$UDID" appearance $mode; sleep 12  # the Home Screen restarts
    rm -f "$WORK"/out/*.png(N); run testPages
    for name in game-day t-status next-train; do
      "$FFMPEG" -v error -y -i "$WORK/out/$name.png" -vf scale=603:-1:flags=lanczos -frames:v 1 "../$name/screenshots/home-screen-$mode.png"
    done
  xcrun simctl ui "$UDID" appearance light
}

for step in "$@"; do ${=step}; done
