import SwiftUI

struct BuildCalculatorView: View {
    @State private var tireWidth: Double = 295
    @State private var tireAspect: Double = 35
    @State private var tireRim: Double = 20
    @State private var gearRatio: Double = 3.92
    @State private var finalDrive: Double = 3.92
    @State private var rpm: Double = 2500
    @State private var result = ""
    
    var body: some View {
        NavigationStack {
            Form {
                Section("Tire Size") {
                    HStack {
                        Text("Width")
                        Slider(value: $tireWidth, in: 225...355, step: 5)
                        Text("\(Int(tireWidth))")
                    }
                    HStack {
                        Text("Aspect")
                        Slider(value: $tireAspect, in: 25...70, step: 5)
                        Text("\(Int(tireAspect))")
                    }
                    HStack {
                        Text("Rim")
                        Slider(value: $tireRim, in: 15...24, step: 1)
                        Text("\(Int(tireRim))\"")
                    }
                }
                
                Section("Gearing") {
                    HStack {
                        Text("Gear Ratio")
                        Slider(value: $gearRatio, in: 2.5...5.0, step: 0.01)
                        Text(String(format: "%.2f", gearRatio))
                    }
                    HStack {
                        Text("Final Drive")
                        Slider(value: $finalDrive, in: 2.5...5.0, step: 0.01)
                        Text(String(format: "%.2f", finalDrive))
                    }
                }
                
                Section("RPM") {
                    HStack {
                        Text("RPM")
                        Slider(value: $rpm, in: 1000...7000, step: 50)
                        Text("\(Int(rpm))")
                    }
                }
                
                Button("Calculate Speed & Ratio") {
                    calculate()
                }
                .frame(maxWidth: .infinity)
                
                if !result.isEmpty {
                    Section("Result") {
                        Text(result)
                            .font(.body)
                    }
                }
            }
            .navigationTitle("Build Calculator")
            .navigationBarTitleDisplayMode(.inline)
            .preferredColorScheme(.dark)
        }
    }
    
    private func calculate() {
        let sidewall = tireWidth * (tireAspect / 100)
        let diameter = (tireRim * 25.4) + (sidewall * 2)
        let circumference = diameter * .pi / 25.4 // inches
        let overallRatio = gearRatio * finalDrive
        let speed = (rpm * circumference) / (overallRatio * 336)
        
        result = """
        Tire Diameter: \(String(format: "%.1f", diameter / 25.4))\"
        Overall Ratio: \(String(format: "%.2f", overallRatio))
        Speed at \(Int(rpm)) RPM: \(String(format: "%.0f", speed)) MPH
        
        Good for highway? \(speed > 70 && speed < 85 ? "Yes" : "Consider different gearing")
        """
    }
}
