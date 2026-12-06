import SwiftUI
import Charts

struct ModOption: Identifiable, Hashable {
    let id = UUID()
    let name: String
    let type: String
    let powerGain: Int
    let torqueGain: Int
    let description: String
}

struct ModSimulatorView: View {
    @State private var selectedHeads = "Stock"
    @State private var selectedCam = "Stock"
    @State private var selectedIntake = "Stock"
    @State private var selectedHeaders = "Stock"
    
    let heads: [ModOption] = [
        ModOption(name: "Stock", type: "Heads", powerGain: 0, torqueGain: 0, description: "Factory heads"),
        ModOption(name: "Ported Stock", type: "Heads", powerGain: 25, torqueGain: 20, description: "Mild port work"),
        ModOption(name: "Trick Flow 220", type: "Heads", powerGain: 55, torqueGain: 45, description: "Aftermarket aluminum"),
        ModOption(name: "Edelbrock Performer", type: "Heads", powerGain: 40, torqueGain: 35, description: "Street/strip heads")
    ]
    
    let cams: [ModOption] = [
        ModOption(name: "Stock", type: "Cam", powerGain: 0, torqueGain: 0, description: "Factory cam"),
        ModOption(name: "Crane Street", type: "Cam", powerGain: 30, torqueGain: 35, description: "Mild street cam"),
        ModOption(name: "Comp Cams HRT", type: "Cam", powerGain: 45, torqueGain: 40, description: "Aggressive street"),
        ModOption(name: "Lunati Voodoo", type: "Cam", powerGain: 50, torqueGain: 38, description: "High lift street")
    ]
    
    let intakes: [ModOption] = [
        ModOption(name: "Stock", type: "Intake", powerGain: 0, torqueGain: 0, description: "Factory intake"),
        ModOption(name: "Cold Air Intake", type: "Intake", powerGain: 12, torqueGain: 10, description: "CAI only"),
        ModOption(name: "Ported Intake", type: "Intake", powerGain: 18, torqueGain: 15, description: "Port matched"),
        ModOption(name: "Aftermarket Manifold", type: "Intake", powerGain: 28, torqueGain: 22, description: "High flow manifold")
    ]
    
    let headers: [ModOption] = [
        ModOption(name: "Stock", type: "Headers", powerGain: 0, torqueGain: 0, description: "Factory manifolds"),
        ModOption(name: "Shorty Headers", type: "Headers", powerGain: 10, torqueGain: 8, description: "Short tube"),
        ModOption(name: "Long Tube Headers", type: "Headers", powerGain: 22, torqueGain: 18, description: "Full length"),
        ModOption(name: "Long Tube + Full Exhaust", type: "Headers", powerGain: 35, torqueGain: 28, description: "Headers + 3\" system")
    ]
    
    var totalPowerGain: Int {
        (heads.first { $0.name == selectedHeads }?.powerGain ?? 0) +
        (cams.first { $0.name == selectedCam }?.powerGain ?? 0) +
        (intakes.first { $0.name == selectedIntake }?.powerGain ?? 0) +
        (headers.first { $0.name == selectedHeaders }?.powerGain ?? 0)
    }
    
    var totalTorqueGain: Int {
        (heads.first { $0.name == selectedHeads }?.torqueGain ?? 0) +
        (cams.first { $0.name == selectedCam }?.torqueGain ?? 0) +
        (intakes.first { $0.name == selectedIntake }?.torqueGain ?? 0) +
        (headers.first { $0.name == selectedHeaders }?.torqueGain ?? 0)
    }
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    // Summary
                    VStack(spacing: 8) {
                        Text("Estimated Gains")
                            .font(.caption.bold())
                            .foregroundColor(.gray)
                        HStack(spacing: 30) {
                            VStack {
                                Text("+\(totalPowerGain)")
                                    .font(.system(size: 42, weight: .black))
                                    .foregroundColor(.green)
                                Text("HP")
                                    .font(.caption)
                                    .foregroundColor(.gray)
                            }
                            VStack {
                                Text("+\(totalTorqueGain)")
                                    .font(.system(size: 42, weight: .black))
                                    .foregroundColor(.orange)
                                Text("TQ")
                                    .font(.caption)
                                    .foregroundColor(.gray)
                            }
                        }
                    }
                    .padding()
                    .frame(maxWidth: .infinity)
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(16)
                    
                    // Selectors
                    ModPicker(title: "Cylinder Heads", selection: $selectedHeads, options: heads)
                    ModPicker(title: "Camshaft", selection: $selectedCam, options: cams)
                    ModPicker(title: "Intake", selection: $selectedIntake, options: intakes)
                    ModPicker(title: "Headers / Exhaust", selection: $selectedHeaders, options: headers)
                    
                    // Notes
                    Text("Gains are approximate for a stock 5.7 Hemi baseline. Actual results vary with tuning, fuel, and supporting mods.")
                        .font(.caption)
                        .foregroundColor(.gray)
                        .padding(.horizontal)
                        .padding(.bottom, 20)
                }
                .padding()
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Mod Simulator")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
}

struct ModPicker: View {
    let title: String
    @Binding var selection: String
    let options: [ModOption]
    
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(.headline)
                .foregroundColor(.white)
            
            Picker(title, selection: $selection) {
                ForEach(options) { option in
                    Text(option.name).tag(option.name)
                }
            }
            .pickerStyle(.segmented)
            
            if let selected = options.first(where: { $0.name == selection }) {
                Text(selected.description)
                    .font(.caption)
                    .foregroundColor(.gray)
                Text("+\(selected.powerGain) hp / +\(selected.torqueGain) tq")
                    .font(.caption.bold())
                    .foregroundColor(.green)
            }
        }
        .padding()
        .background(Color.white.opacity(0.05))
        .cornerRadius(14)
    }
}
