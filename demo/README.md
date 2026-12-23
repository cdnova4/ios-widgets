# Widget Demo

Runs this repo's `widget.js` files as real Home Screen widgets in the iOS Simulator, to test them and to record the README's GIFs and screenshots.

It is a stand-in for the Claude app's widget runtime, not the runtime itself. It covers only what these three widgets use, so a new widget may need more node types.

## Record

You need Xcode with an iOS 26 simulator, and `ffmpeg`.

```sh
./record.sh setup          # build, create a "Widget Demo" simulator, add the widgets to its Home Screen
./record.sh clips shots    # record the GIFs, take the dark mode screenshots
```

The data is live, so every run looks different. Game Day looks best on a day with games. The taps are screen positions on an iPhone 17 Pro.

## How it works

- `Widgets/runtime.js`: the functions a widget calls (`VStack`, `Text`, `fetch`, `location`...), which build a JSON tree.
- `Widgets/Engine.swift`: runs `widget.js` in JavaScriptCore.
- `Widgets/Store.swift`: keeps each widget's state, and runs its load, taps and renders.
- `Widgets/Renderer.swift`: draws the tree with SwiftUI. Buttons are App Intents that run the widget's own actions.
- `UITests/DemoTests.swift`: adds the widgets to the Home Screen and taps through each clip.

Icons are from [Phosphor](https://phosphoricons.com) ([MIT License](PHOSPHOR-LICENSE)).
