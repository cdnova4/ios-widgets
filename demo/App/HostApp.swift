import CoreLocation
import SwiftUI

@main struct HostApp: App {
    var body: some Scene {
        WindowGroup {
            VStack(spacing: 12) {
                Text("Widget Demo").font(.title.bold())
                Text("Runs this repo's widget.js files as Home Screen widgets, for testing and for recording the README. It is not the Claude app.")
                    .multilineTextAlignment(.center).foregroundStyle(.secondary)
            }.padding(32).onAppear { CLLocationManager().requestWhenInUseAuthorization() }
        }
    }
}
