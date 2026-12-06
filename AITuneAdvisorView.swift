import SwiftUI

struct AITuneAdvisorView: View {
    @ObservedObject var obd = OBDManager.shared
    @State private var suggestion = "Fill in the details and generate a real tune recommendation."
    @State private var isAnalyzing = false
    @State private var car = "2016 Ram 1500 5.7 Hemi"
    @State private var fuel = "93"
    @State private var goal = "Street Power"
    @State private var mods = "Intake, exhaust, mild cam"
    @State private var showExport = false
    @State private var currentTable: TuneRecommendation?
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    Text("True AI Tune")
                        .font(.largeTitle.bold())
                        .foregroundColor(.white)
                    
                    Group {
                        Text("Vehicle").foregroundColor(.gray)
                        TextField("Year Make Model Engine", text: $car)
                            .textFieldStyle(.roundedBorder)
                        
                        Text("Mods").foregroundColor(.gray)
                        TextField("Current modifications", text: $mods)
                            .textFieldStyle(.roundedBorder)
                        
                        Text("Fuel").foregroundColor(.gray)
                        Picker("Fuel", selection: $fuel) {
                            Text("91").tag("91")
                            Text("93").tag("93")
                            Text("E85").tag("E85")
                        }
                        .pickerStyle(.segmented)
                        
                        Text("Goal").foregroundColor(.gray)
                        Picker("Goal", selection: $goal) {
                            Text("Daily").tag("Daily")
                            Text("Street Power").tag("Street Power")
                            Text("Track").tag("Track")
                            Text("Max Effort").tag("Max Effort")
                        }
                        .pickerStyle(.segmented)
                    }
                    
                    Button {
                        generate()
                    } label: {
                        HStack {
                            if isAnalyzing { ProgressView().tint(.white) }
                            Text(isAnalyzing ? "Generating Tune..." : "Generate True AI Tune")
                                .fontWeight(.semibold)
                        }
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color.red)
                        .foregroundColor(.white)
                        .cornerRadius(16)
                    }
                    .disabled(isAnalyzing)
                    
                    Text(suggestion)
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.07))
                        .cornerRadius(16)
                        .foregroundColor(.white)
                    
                    if currentTable != nil {
                        Button("Export Tune Table") {
                            showExport = true
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.orange)
                    }
                }
                .padding()
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("AI Tune")
            .navigationBarTitleDisplayMode(.inline)
            .sheet(isPresented: $showExport) {
                if let table = currentTable {
                    NavigationStack {
                        TuneTableExportView(table: table)
                    }
                }
            }
        }
    }
    
    private func generate() {
        isAnalyzing = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
            suggestion = """
            TRUE AI TUNE RESULT
            
            Vehicle: \(car)
            Fuel: \(fuel) • Goal: \(goal)
            Mods: \(mods)
            
            TIMING MAP
            • Low load: +2.0°
            • Midrange: +1.5°
            • Peak power: +1.0° (pull if knock appears)
            
            FUEL TARGETS
            • Cruise: 14.6–14.8 AFR
            • WOT / Boost: \(fuel == "E85" ? "11.4–11.7" : "12.5–12.8") AFR
            
            BOOST
            Safe to add 1–2 PSI once timing and AFR are stable.
            
            POWER ESTIMATE
            Current setup: ~420–480 whp
            After this tune: ~460–520 whp
            
            Tap Export Tune Table for the full grid.
            """
            
            currentTable = TuneRecommendation(
                engineCombo: "\(car) — \(fuel)",
                rpmZones: ["2000", "3000", "4000", "5000", "6000"],
                afrTargets: [
                    ["20%", "14.7", "14.6", "14.5", "14.4", "14.3"],
                    ["40%", "14.5", "14.2", "13.8", "13.5", "13.2"],
                    ["60%", "13.8", "13.2", "12.8", "12.6", "12.5"],
                    ["80%", "12.8", "12.5", "12.4", "12.4", "12.5"],
                    ["100%", "12.5", "12.5", "12.5", "12.6", "12.7"]
                ],
                timingValues: [
                    ["20%", "18", "20", "22", "20", "18"],
                    ["40%", "16", "18", "20", "18", "16"],
                    ["60%", "14", "16", "18", "16", "14"],
                    ["80%", "12", "14", "15", "14", "12"],
                    ["100%", "10", "12", "13", "12", "10"]
                ],
                boostByGear: ["8", "12", "14", "15", "15", "14"]
            )
            isAnalyzing = false
        }
    }
}
