import CoreLocation
import XCTest

final class DemoTests: XCTestCase {
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    func save(_ name: String) {
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(filePath: "\(dir)/\(name).png"))
    }
    /// The gallery lists small, medium and large of Game Day, then of Next Train, then of T Status.
    func add(_ widget: Int, _ size: Int) {
        home.buttons["Edit"].firstMatch.tap()
        home.buttons["Add Widget"].firstMatch.tap()
        let search = home.searchFields.firstMatch
        XCTAssert(search.waitForExistence(timeout: 10)); sleep(1)
        search.tap(); search.typeText("Widget Demo")
        let result = home.cells["Widget Demo"].firstMatch
        XCTAssert(result.waitForExistence(timeout: 10)); result.tap(); sleep(2)
        for _ in 0..<(widget * 3 + size) {
            home.coordinate(withNormalizedOffset: CGVector(dx: 0.85, dy: 0.55)).press(forDuration: 0.02, thenDragTo: home.coordinate(withNormalizedOffset: CGVector(dx: 0.1, dy: 0.55)), withVelocity: .fast, thenHoldForDuration: 0)
            usleep(700_000)
        }
        home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).allElementsBoundByIndex.last!.tap()
        // Next Train makes iOS ask once whether these widgets may use the location.
        allowLocation()
    }
    func allowLocation() {
        let allow = home.buttons["Allow"].firstMatch
        if allow.waitForExistence(timeout: 2) { allow.tap(); sleep(1) }
    }
    func startEditing() {
        allowLocation()
        XCUIDevice.shared.press(.home); sleep(1)
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.72)).press(forDuration: 2); sleep(1)
    }
    func testPlace() {
        startEditing()
        home.swipeLeft(); sleep(1)
        add(0, 2); add(1, 1)
        home.swipeLeft(); sleep(1)
        add(2, 2); add(2, 1)
        home.swipeLeft(); sleep(1)
        add(1, 2); add(0, 0); add(2, 0)
        home.buttons["Done"].firstMatch.tap(); sleep(2)
    }

    // MARK: Clips. record.sh starts and stops the screen recording when these files appear, and draws a dot at each tap.

    private var dir: String { ProcessInfo.processInfo.environment["SHOTS"] ?? NSTemporaryDirectory() }
    private var taps: [String] { get { Self.log } set { Self.log = newValue } }
    private static var log: [String] = []

    func goTo(page: Int) {
        XCUIDevice.shared.press(.home); sleep(1); XCUIDevice.shared.press(.home); sleep(1)
        for _ in 0..<page { home.swipeLeft(velocity: .fast); usleep(800_000) }
        sleep(1)
    }
    func clip(_ name: String, _ steps: () -> Void) {
        taps = []
        FileManager.default.createFile(atPath: "\(dir)/ready", contents: nil)
        for _ in 0..<100 where !FileManager.default.fileExists(atPath: "\(dir)/go") { usleep(100_000) }
        sleep(1); steps()
        try? taps.joined(separator: "\n").write(toFile: "\(dir)/taps", atomically: true, encoding: .utf8)
        FileManager.default.createFile(atPath: "\(dir)/done", contents: nil)
        sleep(2)
    }
    /// Taps a point of the screen, then waits.
    func tap(_ x: CGFloat, _ y: CGFloat, wait: Double) {
        let point = home.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y))
        let before = Date().timeIntervalSince1970
        point.tap()
        taps.append("\(before) \(Date().timeIntervalSince1970) \(x) \(y)")
        Thread.sleep(forTimeInterval: wait)
    }
    func at(_ lat: Double, _ lng: Double) { XCUIDevice.shared.location = XCUILocation(location: CLLocation(latitude: lat, longitude: lng)) }

    func testGameDay() {
        at(42.35639, -71.06242)
        goTo(page: 2)
        tap(345, 124, wait: 4)                                        // fresh train times
        tap(175, 324, wait: 1); tap(340, 368, wait: 4)                // the NBA, with fresh games
        clip("game-day") {
            tap(338, 621, wait: 1.5)                                  // next page of tonight's NBA games
            tap(70, 324, wait: 1.2)                                   // NFL
            for _ in 0..<2 { tap(182, 368, wait: 2) }                 // two days ahead
            sleep(1)
            for _ in 0..<2 { tap(182, 368, wait: 2) }                 // and two more
            sleep(2)
        }
        tap(175, 324, wait: 2)                                        // back to the NBA
    }
    func testNextTrain() {
        at(42.35639, -71.06242)                                        // Park Street, the home station
        goTo(page: 4)
        clip("next-train") {
            tap(345, 470, wait: 6)
            at(42.3734, -71.1189)                                      // Harvard Square
            tap(345, 470, wait: 6)
        }
        at(42.35639, -71.06242); tap(345, 470, wait: 5)
    }
    func testTStatus() {
        goTo(page: 3); tap(344, 440, wait: 3)                          // a refresh goes back to page 1
        clip("t-status") {
            tap(344, 440, wait: 2.5)
            tap(296, 121, wait: 2.5)
            sleep(1)
        }
    }
    /// One still of each page: Game Day on the NFL's next Sunday, T Status, and Next Train with fresh times.
    func testPages() {
        at(42.35639, -71.06242)
        goTo(page: 4); tap(345, 470, wait: 5); save("next-train")
        goTo(page: 3); tap(344, 440, wait: 3); save("t-status")
        goTo(page: 2); tap(70, 324, wait: 1.5)
        let days = 8 - Calendar.current.component(.weekday, from: .now)
        for _ in 0..<(days % 7) { tap(182, 368, wait: 2) }
        save("game-day")
        tap(175, 324, wait: 1)
    }
}
