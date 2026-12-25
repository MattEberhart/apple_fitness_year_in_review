import XCTest

final class ConnectTests: XCTestCase {
    func testConnectsToHealthAndShowsRecap() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-seedHealth"]
        app.launch()

        let connect = app.webViews.buttons["Connect Apple Health"]
        let title = app.webViews.staticTexts["Your victory lap."]
        XCTAssertTrue(connect.waitForExistence(timeout: 20))
        capture("1 landing")
        connect.tap()
        XCTAssertTrue(app.webViews.staticTexts["Building your year"].waitForExistence(timeout: 5), app.debugDescription)

        grantAccess(app, history: "All Recorded Data and Future Data")

        XCTAssertTrue(title.waitForExistence(timeout: 30), app.debugDescription)
        XCTAssertTrue(card(app, "3 workouts logged").waitForExistence(timeout: 5), app.debugDescription)
        capture("3 recap")

        for expected in ["2 kinds of workout", "8 running miles. runs logged: 2. longest run: 5 mi", "2 walk workout miles",
                         "20,345 steps taken. best step day: 12,345", "3 days in your best streak",
                         "12,345 steps on jan 2", "1.3× the statue of liberty"] {
            swipe(app, to: expected)
        }
        capture("4 last card")
        app.webViews.firstMatch.swipeRight()
        waitUntilShown(app, "12,345 steps on jan 2")

        app.webViews.buttons["Refresh from Apple Health"].tap()
        capture("refreshing")
        let share = app.webViews.buttons["Share"].firstMatch
        let refreshed = expectation(for: NSPredicate { _, _ in share.exists && share.isHittable }, evaluatedWith: nil)
        XCTAssertEqual(XCTWaiter().wait(for: [refreshed], timeout: 20), .completed, "Refreshing should finish")
        waitUntilShown(app, "12,345 steps on jan 2")

        for (option, name) in [("This card", "5 share card"), ("All cards", "6 share all"), ("Slideshow video", "7 share video")] {
            app.webViews.buttons["Share"].firstMatch.tap()
            let button = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", option)).firstMatch
            XCTAssertTrue(button.waitForExistence(timeout: 5), app.debugDescription)
            if option == "This card" { capture("5 share options") }
            button.tap()
            let sheet = app.otherElements["ActivityListView"]
            XCTAssertTrue(sheet.waitForExistence(timeout: 90), app.debugDescription)
            capture(name)
            // Tap above the sheet to close it.
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.25)).tap()
            let share = app.webViews.buttons["Share"].firstMatch
            let closed = expectation(for: NSPredicate { _, _ in share.exists && share.isHittable }, evaluatedWith: nil)
            XCTAssertEqual(XCTWaiter().wait(for: [closed], timeout: 10), .completed, "The share sheet should close")
        }
    }

    func testLimitedHistoryOffersTheFullYear() throws {
        guard #available(iOS 27, *) else { throw XCTSkip("Earlier versions always share the full history") }
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-seedHealth", "-limitedHistory"]
        app.launch()
        let connect = app.webViews.buttons["Connect Apple Health"]
        XCTAssertTrue(connect.waitForExistence(timeout: 20))
        connect.tap()
        grantAccess(app, history: "Past 30 Days and Future Data")

        XCTAssertTrue(card(app, "3 workouts logged").waitForExistence(timeout: 30), app.debugDescription)
        let notice = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Only showing since'")).firstMatch
        XCTAssertTrue(notice.waitForExistence(timeout: 5), app.debugDescription)
        capture("limited history")
        notice.tap()
        XCTAssertTrue(app.webViews.buttons["Check again"].waitForExistence(timeout: 5), app.debugDescription)
        capture("access steps")
    }

    /// The permission sheet belongs to another process. iOS 27 adds a second page that asks how much history to share.
    private func grantAccess(_ app: XCUIApplication, history: String) {
        for sheet in [app, XCUIApplication(bundleIdentifier: "com.apple.HealthPrivacyService")] {
            let all = sheet.descendants(matching: .any).matching(NSPredicate(
                format: "label == 'Turn On All' OR identifier == 'UIA.Health.AuthSheet.AllCategoryButton'")).firstMatch
            guard all.waitForExistence(timeout: 8) else { continue }
            capture("permission")
            all.tap()
            let proceed = sheet.descendants(matching: .any).matching(NSPredicate(format: "label IN {'Allow', 'Continue'}")).firstMatch
            for _ in 0..<6 where !proceed.isHittable { sheet.swipeUp() }
            proceed.tap()
            if #available(iOS 27, *) {
                let choice = sheet.staticTexts[history].firstMatch
                XCTAssertTrue(choice.waitForExistence(timeout: 5), sheet.debugDescription)
                choice.tap()
                capture("permission history")
                sheet.buttons["Allow"].firstMatch.tap()
            }
            return
        }
    }

    func testSampleDataWithoutHealthAccess() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-seedHealth"]
        app.launch()
        let demo = app.webViews.buttons["Try with sample data"]
        XCTAssertTrue(demo.waitForExistence(timeout: 20))
        capture("sample 0")
        demo.tap()
        let first = card(app, "214 workouts logged")
        waitUntilShown(app, "214 workouts logged")
        sleep(1)
        capture("swipe hint")
        sleep(3)
        capture("sample 1")
        let frame = first.frame
        first.doubleTap()
        sleep(1)
        XCTAssertEqual(first.frame.width, frame.width, accuracy: 2, "A double tap should not zoom")

        app.webViews.buttons["Themes"].tap()
        for theme in ["Sunset", "Midnight"] {
            app.webViews.switches[theme].tap()
            sleep(1)
            capture("theme \(theme)")
        }
        app.webViews.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3)).tap()

        for (index, expected) in ["4 kinds of workout", "412.6 running miles", "functional strength training sessions",
                                  "181.4 walk workout miles", "2,845,196 steps taken", "11 days in your best streak",
                                  "of workouts in the morning", "more workouts than 2025", "the height of everest",
                                  "121 days over 10,000 steps", "dawn patrol"].enumerated() {
            swipe(app, to: expected)
            capture("sample \(index + 2)")
        }
    }

    /// Takes the App Store screenshots: the best cards, each in a different theme.
    func testStoreScreenshots() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-seedHealth"]
        app.launch()
        let demo = app.webViews.buttons["Try with sample data"]
        XCTAssertTrue(demo.waitForExistence(timeout: 20))
        demo.tap()
        waitUntilShown(app, "214 workouts logged")
        sleep(5)
        capture("store 1")
        let themes = ["4 kinds of workout": "Sunset", "of workouts in the morning": "Midnight", "more workouts than 2025": "Trail",
                      "the height of everest": "Arcade", "dawn patrol": "Champion"]
        var number = 1
        for expected in ["4 kinds of workout", "412.6 running miles", "functional strength training sessions",
                         "181.4 walk workout miles", "2,845,196 steps taken", "11 days in your best streak",
                         "of workouts in the morning", "more workouts than 2025", "the height of everest",
                         "121 days over 10,000 steps", "dawn patrol"] {
            swipe(app, to: expected)
            guard let theme = themes[expected] else { continue }
            app.webViews.buttons["Themes"].tap()
            let choice = app.webViews.switches[theme]
            XCTAssertTrue(choice.waitForExistence(timeout: 5), app.debugDescription)
            let picker = app.webViews.firstMatch
            for _ in 0..<8 where !app.frame.contains(choice.frame) {
                picker.coordinate(withNormalizedOffset: CGVector(dx: 0.8, dy: 0.88))
                    .press(forDuration: 0.05, thenDragTo: picker.coordinate(withNormalizedOffset: CGVector(dx: 0.4, dy: 0.88)))
                sleep(1)
            }
            choice.tap()
            sleep(1)
            if theme == "Arcade" { capture("store themes") }
            picker.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3)).tap()
            sleep(3)
            number += 1
            capture("store \(number)")
        }
        app.webViews.buttons["Share"].firstMatch.tap()
        sleep(1)
        capture("store share")
    }

    private func swipe(_ app: XCUIApplication, to text: String) {
        app.webViews.firstMatch.swipeLeft()
        waitUntilShown(app, text)
    }

    /// Every card is in the page at once, so check that this one is in the middle of the screen.
    private func waitUntilShown(_ app: XCUIApplication, _ text: String) {
        let element = card(app, text)
        XCTAssertTrue(element.waitForExistence(timeout: 5), app.debugDescription)
        let middle = app.windows.firstMatch.frame.midX
        let shown = expectation(for: NSPredicate { _, _ in abs(element.frame.midX - middle) < 5 }, evaluatedWith: nil)
        XCTAssertEqual(XCTWaiter().wait(for: [shown], timeout: 8), .completed, "\(text) should be on screen")
    }

    private func card(_ app: XCUIApplication, _ text: String) -> XCUIElement {
        app.webViews.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch
    }

    private func capture(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }
}
