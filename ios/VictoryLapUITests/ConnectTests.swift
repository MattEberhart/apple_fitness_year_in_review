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

        // The permission sheet belongs to another process and only appears the first time.
        for sheet in [app, XCUIApplication(bundleIdentifier: "com.apple.HealthPrivacyService")] {
            let all = sheet.descendants(matching: .any)["Turn On All"].firstMatch
            guard all.waitForExistence(timeout: 8) else { continue }
            capture("2 permission")
            all.tap()
            sheet.buttons["Allow"].firstMatch.tap()
            break
        }

        XCTAssertTrue(title.waitForExistence(timeout: 30), app.debugDescription)
        XCTAssertTrue(card(app, "3 workouts logged").waitForExistence(timeout: 5), app.debugDescription)
        capture("3 recap")

        let next = app.webViews.buttons["Next card"]
        for expected in ["8 running miles. runs logged: 2. longest run: 5 mi", "2 walk workout miles",
                         "20,345 steps taken. best step day: 12,345", "3 days in your best streak"] {
            next.tap()
            XCTAssertTrue(card(app, expected).waitForExistence(timeout: 5), app.debugDescription)
        }
        capture("4 last card")
        card(app, "3 days in your best streak").swipeRight()
        XCTAssertTrue(card(app, "20,345 steps taken").waitForExistence(timeout: 5), app.debugDescription)

        let share = app.webViews.buttons["Share card"]
        XCTAssertTrue(share.isHittable, "Share should be visible without scrolling")
        share.tap()
        XCTAssertTrue(app.otherElements["ActivityListView"].waitForExistence(timeout: 15), app.debugDescription)
        capture("5 share")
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
