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

        for (button, name) in [("This card", "5 share card"), ("All cards", "6 share all"), ("Share slideshow", "7 share video")] {
            let share = app.webViews.buttons[button]
            XCTAssertTrue(share.waitForExistence(timeout: 5) && share.isHittable, "\(button) should not need scrolling")
            share.tap()
            let sheet = app.otherElements["ActivityListView"]
            XCTAssertTrue(sheet.waitForExistence(timeout: 30), app.debugDescription)
            capture(name)
            sheet.swipeDown(velocity: .fast)
            XCTAssertTrue(sheet.waitForNonExistence(timeout: 5), "The share sheet should close")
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
        for (index, expected) in ["214 workouts logged", "412.6 running miles", "181.4 walk workout miles",
                                  "2,845,196 steps taken", "11 days in your best streak"].enumerated() {
            if index > 0 { app.webViews.buttons["Next card"].tap() }
            XCTAssertTrue(card(app, expected).waitForExistence(timeout: 5), app.debugDescription)
            capture("sample \(index + 1)")
        }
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
