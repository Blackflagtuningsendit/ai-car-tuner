import SwiftUI

struct LegalTuningGuideView: View {
    @State private var selectedPlatform = "GM / Chrysler / Ford"
    
    let platforms = ["GM / Chrysler / Ford", "BMW / Audi / VW", "Diesel Trucks", "Sport Compact"]
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Text("Legal Tuning Guide")
                        .font(.largeTitle.bold())
                        .foregroundColor(.white)
                    
                    Text("Use licensed tools only. This app never flashes your ECU.")
                        .foregroundColor(.gray)

                    VStack(alignment: .leading, spacing: 8) {
                        Text("Legal")
                            .font(.headline)
                            .foregroundColor(.red)
                        Text("In the US, right-to-repair and Magnuson-Moss mean unlocking your own ECU is clean. The gray area is only in redistributing vendor definitions and in warranty denial. In the EU, the 2019 motor vehicle block exemption covers access to repair info. Nobody is getting prosecuted for flashing their own car or truck.")
                            .foregroundColor(.white)
                    }
                    .padding()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(12)
                    
                    Picker("Platform", selection: $selectedPlatform) {
                        ForEach(platforms, id: \.self) { Text($0) }
                    }
                    .pickerStyle(.segmented)
                    
                    // Recommended tool
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Recommended Tool")
                            .font(.headline)
                            .foregroundColor(.red)
                        Text(toolRecommendation)
                            .foregroundColor(.white)
                    }
                    .padding()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(12)
                    
                    // Steps
                    VStack(alignment: .leading, spacing: 12) {
                        Text("Legal Flash Steps")
                            .font(.headline)
                            .foregroundColor(.red)
                        
                        step(1, "Buy the licensed interface and software for your platform.")
                        step(2, "Read and save the stock calibration as your baseline.")
                        step(3, "Open the vendor’s editor. Use the tables exported from this app as a starting guide.")
                        step(4, "Make changes only inside the licensed software.")
                        step(5, "Flash the new calibration with the official tool.")
                        step(6, "Log PIDs and compare to the baseline. Adjust and re-flash if needed.")
                    }
                    .padding()
                    .background(Color.white.opacity(0.06))
                    .cornerRadius(12)
                    
                    Text("Always follow the tool vendor’s instructions and local laws. Never use unauthorized methods.")
                        .font(.caption)
                        .foregroundColor(.gray)
                        .padding(.top, 8)
                }
                .padding()
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Legal Guide")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
    
    private var toolRecommendation: String {
        switch selectedPlatform {
        case "GM / Chrysler / Ford":
            return "HP Tuners MPVI3 or EFI Live. Both handle security access and writing for you."
        case "BMW / Audi / VW":
            return "MHD, BootMod3, or APR. These provide pre-loaded maps and licensed flashing."
        case "Diesel Trucks":
            return "EFI Live, EZ Lynk, or HP Tuners (select models)."
        case "Sport Compact":
            return "Hondata, EcuTek, or COBB Accessport with vendor-approved maps."
        default:
            return "Use the manufacturer-approved or commercially licensed tool for your vehicle."
        }
    }
    
    private func step(_ number: Int, _ text: String) -> some View {
        HStack(alignment: .top, spacing: 10) {
            Text("\(number)")
                .font(.headline)
                .foregroundColor(.black)
                .frame(width: 28, height: 28)
                .background(Color.red)
                .clipShape(Circle())
            Text(text)
                .foregroundColor(.white)
            Spacer()
        }
    }
}
