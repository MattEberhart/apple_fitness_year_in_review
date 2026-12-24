import SwiftUI

@main
struct VictoryLapApp: App {
    var body: some Scene {
        WindowGroup {
            RecapView()
                .ignoresSafeArea(edges: .bottom)
                .background(Color(red: 17 / 255, green: 19 / 255, blue: 18 / 255).ignoresSafeArea())
                .preferredColorScheme(.dark)
        }
    }
}
