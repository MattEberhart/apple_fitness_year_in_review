import Foundation
#if canImport(FoundationModels)
import FoundationModels
#endif

/// Writes a nickname for the year with Apple's on-device model. Nothing leaves the iPhone.
/// The web code uses its own wording when this returns nil or an answer that does not fit.
enum PersonaWriter {
    static func write(from facts: [String]) async throws -> [String: String]? {
        #if canImport(FoundationModels)
        guard #available(iOS 26, *), !facts.isEmpty, case .available = SystemLanguageModel.default.availability else { return nil }
        let session = LanguageModelSession(instructions: """
            You write the last card of a fun, upbeat fitness year in review. \
            Give the person a playful nickname and one short, warm line that suits their facts. \
            Never use numbers. Never mention weight, looks, health conditions or medical advice.
            """)
        let persona = try await session.respond(
            to: "Facts about this person's year:\n" + facts.map { "- \($0)" }.joined(separator: "\n"),
            generating: Persona.self
        ).content
        return ["name": persona.name, "line": persona.line]
        #else
        return nil
        #endif
    }
}

#if canImport(FoundationModels)
@available(iOS 26, *)
@Generable
private struct Persona {
    @Guide(description: "A nickname of two or three short words, such as Dawn Patrol")
    var name: String
    @Guide(description: "One playful sentence of at most twelve words")
    var line: String
}
#endif
