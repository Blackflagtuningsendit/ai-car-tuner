import SwiftUI
import Charts

struct PowerCurvePoint: Identifiable {
    let id = UUID()
    let rpm: Double
    let power: Double
    let boost: Double
}

struct PowerCurvesView: View {
    @ObservedObject var obd = OBDManager.shared
    @State private var currentRun: [PowerCurvePoint] = []
    @State private var baselineRun: [PowerCurvePoint] = []
    @State private var isRecording = false
    @State private var recordingStart: Date?
    
    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                // Chart
                Chart {
                    ForEach(baselineRun) { point in
                        LineMark(
                            x: .value("RPM", point.rpm),
                            y: .value("Power", point.power)
                        )
                        .foregroundStyle(.gray)
                        .interpolationMethod(.catmullRom)
                    }
                    
                    ForEach(currentRun) { point in
                        LineMark(
                            x: .value("RPM", point.rpm),
                            y: .value("Power", point.power)
                        )
                        .foregroundStyle(.red)
                        .interpolationMethod(.catmullRom)
                    }
                }
                .chartXAxisLabel("RPM")
                .chartYAxisLabel("Est. Power")
                .frame(height: 280)
                .padding()
                .background(Color.white.opacity(0.05))
                .cornerRadius(16)
                
                // Legend
                HStack(spacing: 20) {
                    HStack {
                        Circle().fill(.gray).frame(width: 10, height: 10)
                        Text("Baseline")
                            .font(.caption)
                            .foregroundColor(.gray)
                    }
                    HStack {
                        Circle().fill(.red).frame(width: 10, height: 10)
                        Text("Current")
                            .font(.caption)
                            .foregroundColor(.red)
                    }
                }
                
                // Controls
                HStack(spacing: 16) {
                    Button(isRecording ? "Stop Recording" : "Record Pull") {
                        toggleRecording()
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(isRecording ? .red : .green)
                    
                    Button("Set as Baseline") {
                        baselineRun = currentRun
                    }
                    .buttonStyle(.bordered)
                    .disabled(currentRun.isEmpty)
                    
                    Button("Clear Current") {
                        currentRun = []
                    }
                    .buttonStyle(.bordered)
                    .tint(.orange)
                }
                .padding(.horizontal)
                
                // Stats
                if !currentRun.isEmpty || !baselineRun.isEmpty {
                    VStack(alignment: .leading, spacing: 6) {
                        if let maxBase = baselineRun.map(\.power).max() {
                            Text("Baseline peak: \(Int(maxBase)) hp")
                                .foregroundColor(.gray)
                        }
                        if let maxCurr = currentRun.map(\.power).max() {
                            Text("Current peak: \(Int(maxCurr)) hp")
                                .foregroundColor(.red)
                        }
                        if let maxBase = baselineRun.map(\.power).max(),
                           let maxCurr = currentRun.map(\.power).max() {
                            let delta = maxCurr - maxBase
                            Text("Change: \(delta >= 0 ? "+" : "")\(Int(delta)) hp")
                                .foregroundColor(delta >= 0 ? .green : .orange)
                        }
                    }
                    .font(.subheadline)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal)
                }
                
                Spacer()
            }
            .padding(.top)
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Power Curves")
            .navigationBarTitleDisplayMode(.inline)
            .onChange(of: obd.currentRPM) { _ in
                if isRecording {
                    recordPoint()
                }
            }
        }
    }
    
    private func toggleRecording() {
        if isRecording {
            isRecording = false
        } else {
            currentRun = []
            isRecording = true
            recordingStart = Date()
        }
    }
    
    private func recordPoint() {
        // Simple estimated power model for demo
        // Real version would use more data or dyno formula
        let rpm = Double(obd.currentRPM)
        guard rpm > 1500 else { return }
        
        let boostFactor = max(1.0, 1.0 + (obd.boostPSI * 0.08))
        let estimatedPower = (rpm / 100.0) * boostFactor * 1.8
        
        let point = PowerCurvePoint(
            rpm: rpm,
            power: estimatedPower,
            boost: obd.boostPSI
        )
        
        // Avoid flooding with identical points
        if currentRun.last?.rpm != rpm {
            currentRun.append(point)
        }
    }
}
