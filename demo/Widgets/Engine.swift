import CoreLocation
import JavaScriptCore
import UIKit

struct ScriptError: Error, LocalizedError { let words: String; var errorDescription: String? { words } }

/// Runs one widget.js in JavaScriptCore. A new one is made for each load, action or render.
final class Engine {
    private let queue = DispatchQueue(label: "widget.js")
    private let context = JSContext()!

    init(kind: String) throws {
        guard let runtime = Bundle.main.url(forResource: "runtime", withExtension: "js"),
              let script = Bundle.main.url(forResource: kind, withExtension: "js") else { throw ScriptError(words: "\(kind).js is not in the bundle") }
        let queue = queue
        var failure: String?
        context.exceptionHandler = { _, e in failure = e?.toString(); print("JS exception:", failure ?? "") }

        let log: @convention(block) (String) -> Void = { print("[\(kind)]", $0) }
        let after: @convention(block) (Double, JSValue) -> Void = { ms, fn in
            queue.asyncAfter(deadline: .now() + ms / 1000) { fn.call(withArguments: []) }
        }
        let fetch: @convention(block) (String, String, JSValue, JSValue) -> Void = { address, method, yes, no in
            guard let url = URL(string: address), url.scheme == "https" else { no.call(withArguments: ["bad address"]); return }
            var request = URLRequest(url: url, timeoutInterval: 10)
            request.httpMethod = method
            URLSession.shared.dataTask(with: request) { data, response, error in
                queue.async {
                    if let http = response as? HTTPURLResponse, let data {
                        yes.call(withArguments: [http.statusCode, String(decoding: data, as: UTF8.self)])
                    } else { no.call(withArguments: [error?.localizedDescription ?? "no reply"]) }
                }
            }.resume()
        }
        let location: @convention(block) (JSValue, JSValue) -> Void = { yes, no in
            Task { @MainActor in
                let fix = await Locator().current()
                queue.async {
                    if let c = fix {
                        yes.call(withArguments: ["{\"latitude\":\(c.coordinate.latitude),\"longitude\":\(c.coordinate.longitude),\"accuracy\":\(max(0, c.horizontalAccuracy)),\"timestamp\":\(Int(c.timestamp.timeIntervalSince1970 * 1000))}"])
                    } else { no.call(withArguments: ["location is off"]) }
                }
            }
        }
        for (name, block) in [("__log", log as Any), ("__after", after as Any), ("__fetch", fetch as Any), ("__location", location as Any)] {
            context.setObject(block, forKeyedSubscript: name as NSString)
        }
        context.evaluateScript("var widget;")
        context.evaluateScript(try String(contentsOf: runtime, encoding: .utf8))
        context.evaluateScript(try String(contentsOf: script, encoding: .utf8))
        if let failure { throw ScriptError(words: failure) }
    }

    func call(_ name: String, _ arguments: [Any] = []) async throws -> String {
        try await withCheckedThrowingContinuation { done in
            queue.async { [self] in
                let yes: @convention(block) (String) -> Void = { done.resume(returning: $0) }
                let no: @convention(block) (String) -> Void = { done.resume(throwing: ScriptError(words: $0)) }
                context.objectForKeyedSubscript("__call").call(withArguments: [name, arguments,
                    JSValue(object: yes, in: context)!, JSValue(object: no, in: context)!])
            }
        }
    }
}

@MainActor final class Locator: NSObject, @preconcurrency CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var done: CheckedContinuation<CLLocation?, Never>?

    func current() async -> CLLocation? {
        let status = manager.authorizationStatus
        guard status == .authorizedWhenInUse || status == .authorizedAlways else { print("location status", status.rawValue); return nil }
        manager.delegate = self
        return await withCheckedContinuation { c in
            done = c
            manager.requestLocation()
            Task { try? await Task.sleep(for: .seconds(8)); finish(manager.location) }
        }
    }
    private func finish(_ fix: CLLocation?) { done?.resume(returning: fix); done = nil }
    func locationManager(_ m: CLLocationManager, didUpdateLocations fixes: [CLLocation]) { finish(fixes.last) }
    func locationManager(_ m: CLLocationManager, didFailWithError error: Error) { print("location", error); finish(manager.location) }
}
