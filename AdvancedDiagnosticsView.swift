import SwiftUI

struct DiagnosticSnapshot: Identifiable {
    let id = UUID()
    let timestamp: Date
    let modules: [ModuleStatus]
}

struct ModuleStatus: Identifiable {
    let id = UUID()
    let name: String
    let codes: Int
    let status: String
}

struct AdvancedDiagnosticsView: View {
    @ObservedObject var obd = OBDManager.shared
    @State private var currentSnapshot: DiagnosticSnapshot?
    @State private var baselineSnapshot: DiagnosticSnapshot?
    @State private var scanning = false
    @State private var showComparison = false
    
    private let defaultModules = [
        ModuleStatus(name: "PCM", codes: 0, status: "OK"),
        ModuleStatus(name: "TCM", codes: 0, status: "OK"),
        ModuleStatus(name: "ABS", codes: 1, status: "Warning"),
        ModuleStatus(name: "BCM", codes: 0, status: "OK"),
        ModuleStatus(name: "Airbag", codes: 0, status: "OK"),
        ModuleStatus(name: "Instrument Cluster", codes: 0, status: "OK")
    ]
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    // Header
                    HStack {
                        VStack(alignment: .leading) {
                            Text("DIAGNOSTICS")
                                .font(.caption.bold())
                                .foregroundColor(.red)
                            Text(scanning ? "Scanning modules..." : "Ready")
                                .font(.title2.bold())
                                .foregroundColor(.white)
                        }
                        Spacer()
                        Button(scanning ? "Scanning..." : "Full Scan") {
                            runScan()
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.red)
                        .disabled(scanning)
                    }
                    .padding(.horizontal)
                    
                    // Current modules
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Current Modules")
                            .font(.headline)
                            .foregroundColor(.white)
                        
                        ForEach(currentSnapshot?.modules ?? defaultModules) { module in
                            ModuleRow(module: module, isBaseline: false)
                        }
                    }
                    .padding()
                    .background(Color.white.opacity(0.05))
                    .cornerRadius(16)
                    .padding(.horizontal)
                    
                    // Baseline comparison
                    if let baseline = baselineSnapshot {
                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                Text("Baseline (Previous)")
                                    .font(.headline)
                                    .foregroundColor(.gray)
                                Spacer()
                                Text(baseline.timestamp, style: .time)
                                    .font(.caption)
                                    .foregroundColor(.gray)
                            }
                            
                            ForEach(baseline.modules) { module in
                                ModuleRow(module: module, isBaseline: true)
                            }
                        }
                        .padding()
                        .background(Color.white.opacity(0.03))
                        .cornerRadius(16)
                        .padding(.horizontal)
                    }
                    
                    // Actions
                    HStack(spacing: 12) {
                        Button("Set as Baseline") {
                            baselineSnapshot = currentSnapshot ?? DiagnosticSnapshot(
                                timestamp: Date(),
                                modules: defaultModules
                            )
                        }
                        .buttonStyle(.bordered)
                        
                        Button("Clear Baseline") {
                            baselineSnapshot = nil
                        }
                        .buttonStyle(.bordered)
                        .tint(.orange)
                    }
                    .padding(.horizontal)
                    
                    // Quick actions
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Quick Actions")
                            .font(.headline)
                            .foregroundColor(.white)
                        
                        ActionButton(title: "Read All Codes", icon: "list.bullet.rectangle")
                        ActionButton(title: "Clear Codes", icon: "trash")
                        ActionButton(title: "Actuator Tests", icon: "bolt.fill")
                        ActionButton(title: "Module Info", icon: "info.circle")
                    }
                    .padding()
                    .background(Color.white.opacity(0.05))
                    .cornerRadius(16)
                    .padding(.horizontal)
                    .padding(.bottom, 30)
                }
                .padding(.top)
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Diagnostics")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
    
    private func runScan() {
        scanning = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.8) {
            currentSnapshot = DiagnosticSnapshot(
                timestamp: Date(),
                modules: defaultModules
            )
            scanning = false
        }
    }
}

struct ModuleRow: View {
    let module: ModuleStatus
    let isBaseline: Bool
    
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(module.name)
                    .font(.subheadline.bold())
                    .foregroundColor(isBaseline ? .gray : .white)
                Text(module.status)
                    .font(.caption)
                    .foregroundColor(module.codes > 0 ? .orange : .green)
            }
            Spacer()
            Text("\(module.codes) codes")
                .font(.caption)
                .foregroundColor(isBaseline ? .gray : .white)
        }
        .padding(.vertical, 6)
    }
}

struct ActionButton: View {
    let title: String
    let icon: String
    
    var body: some View {
        HStack {
            Image(systemName: icon)
                .foregroundColor(.red)
                .frame(width: 24)
            Text(title)
                .foregroundColor(.white)
            Spacer()
            Image(systemName: "chevron.right")
                .font(.caption)
                .foregroundColor(.gray)
        }
        .padding(.vertical, 8)
    }
}
