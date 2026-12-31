import XCTest

/// Uses OS like a person: real Safari, real touches, real keyboard, real hand-over to Messages.
/// Screenshots land in /tmp/os-bilder on the Mac.
final class OSCheckUITests: XCTestCase {
    private let address = URL(string: "http://localhost:8765/")!
    private let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    private let webApp = XCUIApplication(bundleIdentifier: "com.apple.webapp")
    private let messages = XCUIApplication(bundleIdentifier: "com.apple.MobileSMS")
    private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    override func setUp() { continueAfterFailure = false }

    func test1Safari() {
        safari.launch()
        safari.open(address)
        introduction(safari, steps: 3)
        shot("safari-1-chats")
        writeMessage(safari, "safari")
        sections(safari, "safari")
    }

    func test2HomeScreen() {
        safari.launch()
        safari.open(address)
        let share = safari.buttons["ShareButton"].firstMatch
        XCTAssertTrue(share.waitForExistence(timeout: 30))
        _ = safari.webViews.buttons["Weiter"].firstMatch.waitForExistence(timeout: 60)
        share.tap()
        let add = safari.descendants(matching: .any).matching(NSPredicate(format: "label == 'Add to Home Screen'")).firstMatch
        for _ in 0..<2 where !add.waitForExistence(timeout: 40) { shot("home-0-ohne-menue"); share.tap() }
        for _ in 0..<5 where !add.isHittable { safari.swipeUp(); sleep(1) }
        shot("home-0-teilen")
        add.tap()
        let confirm = safari.buttons["Add"].firstMatch
        XCTAssertTrue(confirm.waitForExistence(timeout: 20))
        for _ in 0..<60 where !confirm.isEnabled { sleep(1) }
        shot("home-1-hinzufuegen")
        confirm.tap()
        sleep(3)
        XCUIDevice.shared.press(.home)
        sleep(3)
        // The icon exists twice, on a home page and in the app library: take the visible one.
        var symbol: XCUIElement?
        for _ in 0..<4 {
            symbol = springboard.icons.matching(identifier: "OS").allElementsBoundByIndex.first { $0.exists && $0.isHittable }
            if symbol != nil { break }
            springboard.swipeLeft()
            sleep(1)
        }
        shot("home-2-symbol")
        guard let symbol else { return XCTFail("Symbol OS fehlt") }
        symbol.tap()
        // Watch the start: a white or grey screen must turn into OS.
        for second in stride(from: 5, through: 120, by: 5) {
            let ready = webApp.webViews.buttons["Weiter"].firstMatch.waitForExistence(timeout: 5)
            print("PRÜFUNG home: nach \(second) s sichtbar \(ready), Zustand \(webApp.state.rawValue), Ansichten \(webApp.webViews.count)")
            if ready || second % 20 == 5 { shot("home-3-start-\(second)") }
            if ready { break }
        }
        introduction(webApp, steps: 2)
        writeMessage(webApp, "home")
        sections(webApp, "home")
    }

    // MARK: - Steps

    private func introduction(_ app: XCUIApplication, steps: Int) {
        for _ in 1..<steps { tap(app, "Weiter") }
        tap(app, "OS starten")
    }

    /// New contact, message with the keyboard open, hand-over by SMS, back to the same chat.
    private func writeMessage(_ app: XCUIApplication, _ name: String) {
        tap(app, "Neu")
        type(app.webViews.textFields["Name"].firstMatch, "Peter Muster")
        type(app.webViews.textFields["Telefon"].firstMatch, "01711234567")
        shot(name + "-2-kontakt")
        tap(app, "Speichern und schreiben")
        let draft = app.webViews.textViews["Nachricht"].firstMatch
        type(draft, "Hallo aus OS")
        sleep(1)
        shot(name + "-3-tastatur")
        let send = app.webViews.buttons["Senden"].firstMatch
        let keyboard = app.keyboards.firstMatch
        if keyboard.exists {
            print("PRÜFUNG \(name): Senden bis \(send.frame.maxY), Tastatur ab \(keyboard.frame.minY), Kopfzeile ab \(app.webViews.buttons["Zurück"].firstMatch.frame.minY)")
            XCTAssertLessThanOrEqual(send.frame.maxY, keyboard.frame.minY + 1, "Tastatur verdeckt den Senden-Knopf")
        } else { print("PRÜFUNG \(name): keine Bildschirmtastatur") }
        // Buttons with an on/off state are listed as switches, so search every kind.
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == 'SMS'")).firstMatch.tap()
        sleep(1)
        tap(app, "Senden")
        if !messages.wait(for: .runningForeground, timeout: 8) {
            shot(name + "-4-rueckfrage")
            for owner in [app, springboard] {
                let open = owner.buttons.matching(NSPredicate(format: "label IN {'Open', 'Öffnen'}")).firstMatch
                if open.exists { open.tap(); break }
            }
        }
        XCTAssertTrue(messages.wait(for: .runningForeground, timeout: 15), "Nachrichten öffnet sich nicht")
        sleep(12) // first start of Messages
        // Messages introduces itself on its first start.
        for _ in 0..<5 {
            let next = messages.buttons.matching(NSPredicate(format: "label IN {'OK', 'Continue', 'Not Now'}")).firstMatch
            guard next.waitForExistence(timeout: 4) else { break }
            next.tap()
            sleep(1)
        }
        shot(name + "-5-nachrichten")
        let text = messages.descendants(matching: .any).matching(NSPredicate(format: "value CONTAINS 'Hallo aus OS' OR label CONTAINS 'Hallo aus OS'")).firstMatch
        print("PRÜFUNG \(name): Text in Nachrichten \(text.waitForExistence(timeout: 10))")
        app.activate()
        sleep(2)
        shot(name + "-6-zurueck")
        XCTAssertTrue(app.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS 'an SMS übergeben'")).firstMatch.waitForExistence(timeout: 15), "Chat nach der Rückkehr nicht da")
        // Speech recognition freezes the simulator in Safari; from the home screen OS uses the keyboard instead.
        if app == webApp {
            tap(app, "Diktieren")
            sleep(1)
            shot(name + "-7-diktat")
            XCTAssertTrue(app.keyboards.firstMatch.exists, "Tastatur zum Diktieren fehlt")
        }
        tap(app, "Zurück")
    }

    private func sections(_ app: XCUIApplication, _ name: String) {
        for section in ["Kontakte", "Anrufe", "Aufgaben", "Mehr"] {
            tap(app, section, prefix: true)
            sleep(1)
            shot("\(name)-8-\(section.lowercased())")
        }
    }

    // MARK: - Helpers

    private func shot(_ name: String) {
        let folder = "/tmp/os-bilder"
        try? FileManager.default.createDirectory(atPath: folder, withIntermediateDirectories: true)
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(folder)/\(name).png"))
    }

    private func tap(_ app: XCUIApplication, _ label: String, prefix: Bool = false) {
        let format = prefix ? "label BEGINSWITH %@" : "label == %@"
        let button = app.webViews.buttons.matching(NSPredicate(format: format, label)).firstMatch
        if !button.waitForExistence(timeout: 20) {
            shot("fehler")
            print("SICHTBAR: \(app.webViews.buttons.allElementsBoundByIndex.prefix(40).map(\.label))")
            XCTFail("Knopf fehlt: \(label)")
        }
        button.tap()
    }

    private func type(_ field: XCUIElement, _ text: String) {
        if !field.waitForExistence(timeout: 20) { shot("fehler"); XCTFail("Feld fehlt: \(field)") }
        field.tap()
        field.typeText(text)
    }
}
