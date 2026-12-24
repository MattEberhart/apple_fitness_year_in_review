#if DEBUG
import HealthKit

/// Fills an empty simulator with known activity for the UI test. Not compiled into release builds.
enum SampleHealth {
    static func seed(_ store: HKHealthStore) async throws {
        let steps = HKQuantityType(.stepCount)
        let distance = HKQuantityType(.distanceWalkingRunning)
        let flights = HKQuantityType(.flightsClimbed)
        let types: [HKSampleType] = [steps, distance, flights, .workoutType()]
        try await store.requestAuthorization(toShare: Set(types), read: Set(types))
        for type in types {
            _ = try? await store.deleteObjects(of: type, predicate: HKQuery.predicateForObjects(from: .default()))
        }

        let calendar = Calendar(identifier: .gregorian)
        let year = calendar.component(.year, from: .now)
        func at(_ day: Int, _ hour: Int) -> Date {
            calendar.date(from: DateComponents(year: year, month: 1, day: day, hour: hour))!
        }
        if ProcessInfo.processInfo.arguments.contains("-seedRecent") {
            let yesterday = calendar.date(byAdding: .day, value: -1, to: calendar.startOfDay(for: .now))!
            return try await store.save(HKQuantitySample(
                type: steps, quantity: HKQuantity(unit: .count(), doubleValue: 9000),
                start: yesterday, end: yesterday.addingTimeInterval(3600)))
        }
        try await store.save([(1, 8000.0), (2, 12345.0)].map { day, count in
            HKQuantitySample(type: steps, quantity: HKQuantity(unit: .count(), doubleValue: count),
                             start: at(day, 0), end: at(day, 1))
        })
        try await store.save(HKQuantitySample(
            type: flights, quantity: HKQuantity(unit: .count(), doubleValue: 40), start: at(1, 12), end: at(1, 13)))
        for (activity, day, miles) in [(HKWorkoutActivityType.running, 1, 3.0), (.running, 2, 5.0), (.walking, 3, 2.0)] {
            let configuration = HKWorkoutConfiguration()
            configuration.activityType = activity
            let builder = HKWorkoutBuilder(healthStore: store, configuration: configuration, device: .local())
            let start = at(day, 0), end = start.addingTimeInterval(1800)
            try await builder.beginCollection(at: start)
            try await builder.addSamples([
                HKQuantitySample(type: distance, quantity: HKQuantity(unit: .mile(), doubleValue: miles), start: start, end: end),
            ])
            try await builder.endCollection(at: end)
            _ = try await builder.finishWorkout()
        }
    }
}
#endif
