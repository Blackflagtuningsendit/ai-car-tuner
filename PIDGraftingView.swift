import SwiftUI
import Charts

struct PIDDataPoint: Identifiable {
    let id = UUID()
    let time: Double
    let rpm: Double
    let boost: Double
    let afr: Double
    let speed: Double
}

struct PIDGraftingView: View {
    @ObservedObject var obd = OBDManager.shared
    @State private var currentTrace: [PIDDataPoint] = []
    @State private var baselineTrace: [PIDDataPoint] = []
    @State private var isRecording = false
    @State private var recordStart: Date?
    @State private var selectedPID = "Boost"
    
    let pidOptions = ["Boost", "AFR", "RPM", "Speed"]
    
    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                // PID selector
                Picker("PID", selection: $selectedPID) {
                    ForEach(pidOptions, id: \.self) { Text($0) }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal)
                
                // Chart
                Chart {
                    ForEach(baselineTrace) { point in
                        LineMark(
                            x: .value("Time", point.time),
                            y: .value("Value", value(for: point, pid: selectedPID))
                        )
                        .foregroundStyle(.gray)
                        .interpolationMethod(.catmullRom)
                    }
                    
                    ForEach(currentTrace) { point in
                        LineMark(
                            x: .value("Time", point.time),
                            y: .value("Value", value(for: point, pid: selectedPID))
                        )
                        .foregroundStyle(.red)
                        .interpolationMethod(.catmullRom)
                    }
                }
                .chartXAxisLabel("Seconds")
                .chartYAxisLabel(selectedPID)
                .frame(height: 260)
                .padding()
                .background(Color.white.opacity(0.05))
                .cornerRadius(16)
                
                // Legend
                HStack(spacing: 20) {
                    Label("Baseline", systemImage: "circle.fill")
                        .foregroundColor(.gray)
                        .font(.caption)
                    Label("Current", systemImage: "circle.fill")
                        .foregroundColor(.red)
                        .font(.caption)
                }
                
                // Controls
                HStack(spacing: 12) {
                    Button(isRecording ? "Stop" : "Record Trace") {
                        toggleRecording()
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(isRecording ? .red : .green)
                    
                    Button("Set Baseline") {
                        baselineTrace = currentTrace
                    }
                    .buttonStyle(.bordered)
                    .disabled(currentTrace.isEmpty)
                    
                    Button("Clear") {
                        currentTrace = []
                    }
                    .buttonStyle(.bordered)
                    .tint(.orange)
                }
                .padding(.horizontal)
                
                // Live values
                HStack(spacing: 20) {
                    VStack {
                        Text("\(obd.currentRPM)")
                            .font(.title3.bold())
                        Text("RPM").font(.caption2).foregroundColor(.gray)
                    }
                    VStack {
                        Text(String(format: "%.1f", obd.boostPSI))
                            .font(.title3.bold())
                        Text("PSI").font(.caption2).foregroundColor(.gray)
                    }
                    VStack {
                        Text(String(format: "%.1f", obd.afr))
                            .font(.title3.bold())
                        Text("AFR").font(.caption2).foregroundColor(.gray)
                    }
                    VStack {
                        Text("\(obd.vehicleSpeed)")
                            .font(.title3.bold())
                        Text("MPH").font(.caption2).foregroundColor(.gray)
                    }
                }
                .foregroundColor(.white)
                .padding(.top, 8)
                
                Spacer()
            }
            .padding(.top)
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("PID Grafting")
            .navigationBarTitleDisplayMode(.inline)
            .onChange(of: obd.currentRPM) { _ in
                if isRecording { recordPoint() }
            }
        }
    }
    
    private func value(for point: PIDDataPoint, pid: String) -> Double {
        switch pid {
        case "Boost": return point.boost
        case "AFR": return point.afr
        case "RPM": return point.rpm
        case "Speed": return point.speed
        default: return point.boost
        }
    }
    
    private func toggleRecording() {
        if isRecording {
            isRecording = false
        } else {
            currentTrace = []
            isRecording = true
            recordStart = Date()
        }
    }
    
    private func recordPoint() {
        guard let start = recordStart else { return }
        let elapsed = Date().timeIntervalSince(start)
        
        let point = PIDDataPoint(
            time: elapsed,
            rpm: Double(obd.currentRPM),
            boost: obd.boostPSI,
            afr: obd.afr,
            speed: Double(obd.vehicleSpeed)
        )
        
        // Limit density
        if currentTrace.last?.time ?? 0 < elapsed - 0.15 {
            currentTrace.append(point)
        }
    }
}
