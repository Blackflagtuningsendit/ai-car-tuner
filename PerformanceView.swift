import SwiftUI
import CoreMotion

struct PerformanceView: View {
    @ObservedObject var obd = OBDManager.shared
    @StateObject private var motion = MotionManager()
    
    // 0-60
    @State private var zeroToSixtyTime: Double? = nil
    @State private var isTiming60 = false
    @State private var startTime60: Date?
    @State private var bestZeroToSixty: Double? = nil
    
    // Quarter mile
    @State private var quarterTime: Double? = nil
    @State private var isTimingQuarter = false
    @State private var startTimeQuarter: Date?
    @State private var bestQuarter: Double? = nil
    @State private var distanceTraveled: Double = 0
    
    // Braking
    @State private var brakingDistance: Double? = nil
    @State private var isBraking = false
    @State private var brakeStartSpeed: Int = 0
    @State private var brakeStartTime: Date?
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 24) {
                    // G-Force
                    VStack(spacing: 8) {
                        Text("G-FORCE")
                            .font(.caption.bold())
                            .foregroundColor(.gray)
                        Text(String(format: "%.2f", motion.gForce))
                            .font(.system(size: 68, weight: .black, design: .rounded))
                            .foregroundColor(motion.gForce > 0.8 ? .red : .white)
                        Text("Current")
                            .font(.caption)
                            .foregroundColor(.gray)
                    }
                    .padding()
                    .frame(maxWidth: .infinity)
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(20)
                    
                    // 0-60
                    PerformanceCard(
                        title: "0-60 MPH",
                        time: zeroToSixtyTime,
                        isTiming: isTiming60,
                        best: bestZeroToSixty,
                        buttonTitle: isTiming60 ? "Stop" : "Start 0-60",
                        buttonColor: isTiming60 ? .red : .green
                    ) {
                        toggle60()
                    }
                    
                    // Quarter Mile
                    PerformanceCard(
                        title: "1/4 Mile",
                        time: quarterTime,
                        isTiming: isTimingQuarter,
                        best: bestQuarter,
                        buttonTitle: isTimingQuarter ? "Stop" : "Start 1/4 Mile",
                        buttonColor: isTimingQuarter ? .red : .orange
                    ) {
                        toggleQuarter()
                    }
                    
                    // Braking
                    VStack(spacing: 12) {
                        Text("60-0 Braking")
                            .font(.headline)
                            .foregroundColor(.white)
                        
                        if let dist = brakingDistance {
                            Text(String(format: "%.0f ft", dist))
                                .font(.system(size: 44, weight: .bold, design: .monospaced))
                                .foregroundColor(.cyan)
                        } else {
                            Text(isBraking ? "Braking..." : "Ready")
                                .font(.title2)
                                .foregroundColor(.gray)
                        }
                        
                        Button(isBraking ? "Cancel" : "Start Brake Test") {
                            toggleBraking()
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(isBraking ? .red : .cyan)
                    }
                    .padding()
                    .frame(maxWidth: .infinity)
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(20)
                    
                    // Current speed
                    VStack {
                        Text("\(obd.vehicleSpeed)")
                            .font(.system(size: 56, weight: .bold, design: .monospaced))
                            .foregroundColor(.white)
                        Text("MPH")
                            .foregroundColor(.gray)
                    }
                    .padding(.bottom, 20)
                }
                .padding()
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Performance")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear { motion.start() }
            .onDisappear { motion.stop() }
            .onChange(of: obd.vehicleSpeed) { _ in
                checkTimers()
            }
        }
    }
    
    private func toggle60() {
        if isTiming60 {
            isTiming60 = false
            startTime60 = nil
        } else {
            isTiming60 = true
            zeroToSixtyTime = nil
            startTime60 = Date()
        }
    }
    
    private func toggleQuarter() {
        if isTimingQuarter {
            isTimingQuarter = false
            startTimeQuarter = nil
        } else {
            isTimingQuarter = true
            quarterTime = nil
            distanceTraveled = 0
            startTimeQuarter = Date()
        }
    }
    
    private func toggleBraking() {
        if isBraking {
            isBraking = false
        } else if obd.vehicleSpeed >= 55 {
            isBraking = true
            brakeStartSpeed = obd.vehicleSpeed
            brakeStartTime = Date()
            brakingDistance = nil
        }
    }
    
    private func checkTimers() {
        // 0-60
        if isTiming60, let start = startTime60, obd.vehicleSpeed >= 60 {
            let time = Date().timeIntervalSince(start)
            zeroToSixtyTime = time
            if bestZeroToSixty == nil || time < bestZeroToSixty! { bestZeroToSixty = time }
            isTiming60 = false
        }
        
        // Quarter mile (approximate using speed integration)
        if isTimingQuarter, let start = startTimeQuarter {
            // Simple distance approximation
            distanceTraveled += Double(obd.vehicleSpeed) * 1.467 * 0.1 // rough feet per tick
            if distanceTraveled >= 1320 { // 1/4 mile in feet
                let time = Date().timeIntervalSince(start)
                quarterTime = time
                if bestQuarter == nil || time < bestQuarter! { bestQuarter = time }
                isTimingQuarter = false
            }
        }
        
        // Braking
        if isBraking, let start = brakeStartTime, obd.vehicleSpeed <= 5 {
            let time = Date().timeIntervalSince(start)
            // Approximate distance (average speed method)
            let avgSpeed = Double(brakeStartSpeed) / 2.0
            brakingDistance = avgSpeed * 1.467 * time
            isBraking = false
        }
    }
}

struct PerformanceCard: View {
    let title: String
    let time: Double?
    let isTiming: Bool
    let best: Double?
    let buttonTitle: String
    let buttonColor: Color
    let action: () -> Void
    
    var body: some View {
        VStack(spacing: 12) {
            Text(title)
                .font(.headline)
                .foregroundColor(.white)
            
            if let t = time {
                Text(String(format: "%.2f s", t))
                    .font(.system(size: 44, weight: .bold, design: .monospaced))
                    .foregroundColor(.green)
            } else {
                Text(isTiming ? "Timing..." : "Ready")
                    .font(.title2)
                    .foregroundColor(.gray)
            }
            
            if let b = best {
                Text("Best: \(String(format: "%.2f", b)) s")
                    .font(.caption)
                    .foregroundColor(.orange)
            }
            
            Button(buttonTitle, action: action)
                .buttonStyle(.borderedProminent)
                .tint(buttonColor)
        }
        .padding()
        .frame(maxWidth: .infinity)
        .background(Color.white.opacity(0.06))
        .cornerRadius(20)
    }
}

class MotionManager: ObservableObject {
    private let motion = CMMotionManager()
    @Published var gForce: Double = 0
    
    func start() {
        guard motion.isAccelerometerAvailable else { return }
        motion.accelerometerUpdateInterval = 0.1
        motion.startAccelerometerUpdates(to: .main) { [weak self] data, _ in
            guard let data = data else { return }
            let g = sqrt(data.acceleration.x * data.acceleration.x +
                         data.acceleration.y * data.acceleration.y +
                         data.acceleration.z * data.acceleration.z)
            self?.gForce = g
        }
    }
    
    func stop() {
        motion.stopAccelerometerUpdates()
    }
}
