import SwiftUI
import WebKit

/// Shows the bundled web app and answers its requests for Health data and sharing.
struct RecapView: UIViewRepresentable {
    func makeCoordinator() -> Bridge { Bridge() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(BundledSite(), forURLScheme: BundledSite.scheme)
        let content = configuration.userContentController
        content.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "victoryLap")
        content.addUserScript(WKUserScript(
            source: "document.documentElement.classList.add('native')",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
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
            case "share":
                guard let name = body["name"] as? String,
                      let data = (body["png"] as? String).flatMap({ Data(base64Encoded: $0) }) else {
                    return (nil, "The card image was invalid.")
                }
                try share(data, name: name)
                return (true, nil)
            default:
                return (nil, "Unknown request.")
            }
        } catch {
            return (nil, error.localizedDescription)
        }
    }

    private func share(_ png: Data, name: String) throws {
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent((name as NSString).lastPathComponent)
        try png.write(to: url)
        guard let presenter = webView?.window?.rootViewController, presenter.presentedViewController == nil else {
            return
        }
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        sheet.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: url) }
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
