import HealthKit

/// Reads Apple Health into the same `{ days, workouts }` shape that src/fitness.js builds from an export.
final class HealthReader {
    private let store = HKHealthStore()
    private let steps = HKQuantityType(.stepCount)
    private let distance = HKQuantityType(.distanceWalkingRunning)
    private let flights = HKQuantityType(.flightsClimbed)
    private let energy = HKQuantityType(.activeEnergyBurned)

    private var readTypes: Set<HKObjectType> {
        var types: Set<HKObjectType> = [steps, distance, flights, energy, .workoutType()]
        #if DEBUG
        // A type the other tests never ask for, so this test gets its own permission sheet.
        if ProcessInfo.processInfo.arguments.contains("-limitedHistory") { types.insert(HKQuantityType(.distanceCycling)) }
        #endif
        return types
    }

    struct Unavailable: LocalizedError {
        var errorDescription: String? { "Apple Health is not available on this device." }
    }

    func read() async throws -> [String: Any] {
        guard HKHealthStore.isHealthDataAvailable() else { throw Unavailable() }
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-seedHealth") { try await SampleHealth.seed(store, reading: readTypes) }
        #endif
        try await store.requestAuthorization(toShare: [], read: readTypes)

        async let stepDays = dailyTotals(steps, unit: .count())
        async let distanceDays = dailyTotals(distance, unit: .meter())
        async let flightDays = dailyTotals(flights, unit: .count())
        async let workouts = readWorkouts()

        var days: [String: [String: Double]] = [:]
        for (field, totals) in [("steps", try await stepDays), ("distance", try await distanceDays), ("flights", try await flightDays)] {
            for (day, value) in totals { days[day, default: ["steps": 0, "distance": 0, "flights": 0]][field] = value }
        }
        var reply: [String: Any] = ["days": days, "workouts": try await workouts]
        if let since = await limitedSince() { reply["since"] = Self.dayKey(since, in: .current) }
        return reply
    }

    /// From iOS 27, people can share only recent data. Returns where that starts, or nil for full history.
    private func limitedSince() async -> Date? {
        #if compiler(>=6.4)
        guard #available(iOS 27, *) else { return nil }
        let dates = try? await store.earliestAuthorizedSampleDate(for: readTypes)
        return dates?.values.max()
        #else
        return nil
        #endif
    }

    /// HealthKit removes the overlap between iPhone and Apple Watch when it calculates these sums.
    private func dailyTotals(_ type: HKQuantityType, unit: HKUnit) async throws -> [String: Double] {
        let calendar = Calendar(identifier: .gregorian)
        let query = HKStatisticsCollectionQueryDescriptor(
            predicate: .quantitySample(type: type),
            options: .cumulativeSum,
            anchorDate: calendar.startOfDay(for: .now),
            intervalComponents: DateComponents(day: 1))
        var totals: [String: Double] = [:]
        for day in try await query.result(for: store).statistics() {
            if let sum = day.sumQuantity()?.doubleValue(for: unit), sum > 0 {
                totals[Self.dayKey(day.startDate, in: calendar.timeZone)] = sum
            }
        }
        return totals
    }

    private func readWorkouts() async throws -> [[String: Any]] {
        let query = HKSampleQueryDescriptor(
            predicates: [.workout()], sortDescriptors: [SortDescriptor(\.startDate)])
        return try await query.result(for: store).map { workout in
            let zone = (workout.metadata?[HKMetadataKeyTimeZone] as? String).flatMap(TimeZone.init(identifier:))
            let meters = workout.statistics(for: distance)?.sumQuantity()?.doubleValue(for: .meter())
            let calories = workout.statistics(for: energy)?.sumQuantity()?.doubleValue(for: .kilocalorie())
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = zone ?? .current
            return [
                "type": workout.workoutActivityType.exportName,
                "date": Self.dayKey(workout.startDate, in: zone ?? .current),
                "hour": calendar.component(.hour, from: workout.startDate),
                "start": workout.startDate.timeIntervalSince1970 * 1000,
                "minutes": workout.duration / 60,
                "distance": meters ?? 0,
                "energy": calories ?? 0,
            ]
        }
    }

    private static func dayKey(_ date: Date, in zone: TimeZone) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    }
}
