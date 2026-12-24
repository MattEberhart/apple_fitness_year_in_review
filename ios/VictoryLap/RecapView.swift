import SwiftUI
import WebKit

/// Shows the bundled web app and answers its requests for Health data and sharing.
struct RecapView: UIViewRepresentable {
    func makeCoordinator() -> Bridge { Bridge() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        #if DEBUG
        // UI tests start from the landing page instead of reconnecting.
        if ProcessInfo.processInfo.arguments.contains("-seedHealth") { configuration.websiteDataStore = .nonPersistent() }
        #endif
        configuration.setURLSchemeHandler(BundledSite(), forURLScheme: BundledSite.scheme)
        let content = configuration.userContentController
        content.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "victoryLap")
        var classes = "'native'"
        if #available(iOS 27, *) { classes += ", 'asks-history'" }
        content.addUserScript(WKUserScript(
            source: "document.documentElement.classList.add(\(classes))",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        // The page fills the screen and pads itself with env(safe-area-inset-*).
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        context.coordinator.webView = webView
        webView.load(URLRequest(url: BundledSite.home))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}
}

@MainActor
final class Bridge: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    weak var webView: WKWebView?
    private let health = HealthReader()

    func userContentController(
        _ controller: WKUserContentController, didReceive message: WKScriptMessage
    ) async -> (Any?, String?) {
        guard let body = message.body as? [String: Any], let action = body["action"] as? String else {
            return (nil, "Unknown request.")
        }
        do {
            switch action {
            case "health":
                return (try await health.read(), nil)
            case "persona":
                return (try await PersonaWriter.write(from: body["facts"] as? [String] ?? []), nil)
            case "share":
                let cards = (body["cards"] as? [[String: String]] ?? []).compactMap { card in
                    card["png"].flatMap { Data(base64Encoded: $0) }.map { (name: card["name"] ?? "card.png", png: $0) }
                }
                guard !cards.isEmpty else { return (nil, "The card images were invalid.") }
                try await share(cards, videoName: body["video"] as? String)
                return (true, nil)
            default:
                return (nil, "Unknown request.")
            }
        } catch {
            return (nil, error.localizedDescription)
        }
    }

    /// Shares the cards as images, or as one slideshow video when a video name is given.
    private func share(_ cards: [(name: String, png: Data)], videoName: String?) async throws {
        // Other apps may still be reading the last share after its sheet closes, so clear it here instead.
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("Share", isDirectory: true)
        try? FileManager.default.removeItem(at: folder)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

        var files: [URL] = []
        if let videoName {
            let url = folder.appendingPathComponent((videoName as NSString).lastPathComponent)
            try await SlideshowVideo.write(cards.map(\.png), to: url)
            files = [url]
        } else {
            for card in cards {
                let url = folder.appendingPathComponent((card.name as NSString).lastPathComponent)
                try card.png.write(to: url)
                files.append(url)
            }
        }
        guard let presenter = webView?.window?.rootViewController, presenter.presentedViewController == nil else {
            return
        }
        let sheet = UIActivityViewController(activityItems: files, applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = webView
        presenter.present(sheet, animated: true)
    }

    // Only the bundled site may load in a page that can ask for Health data.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        action.request.url?.scheme == BundledSite.scheme ? .allow : .cancel
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.load(URLRequest(url: BundledSite.home))
    }
}
