import SwiftUI

struct PartItem: Identifiable {
    let id = UUID()
    let name: String
    let manufacturer: String
    let price: String
    let url: String
    let category: String
}

struct DreamBuildView: View {
    @State private var description = "2016 Ram 1500 5.7 Hemi single turbo, long tubes, full exhaust, forged bottom end"
    @State private var parts: [PartItem] = []
    @State private var isGenerating = false
    @State private var powerEstimate = ""
    @State private var costEstimate = ""
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Text("Dream Build")
                        .font(.largeTitle.bold())
                        .foregroundColor(.white)
                    
                    TextEditor(text: $description)
                        .frame(minHeight: 110)
                        .padding(14)
                        .background(Color.white.opacity(0.07))
                        .cornerRadius(16)
                        .foregroundColor(.white)
                        .scrollContentBackground(.hidden)
                    
                    Button {
                        generate()
                    } label: {
                        HStack {
                            if isGenerating { ProgressView().tint(.black) }
                            Text(isGenerating ? "Building..." : "Generate Full Parts List")
                                .fontWeight(.semibold)
                        }
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color.orange)
                        .foregroundColor(.black)
                        .cornerRadius(16)
                    }
                    .disabled(isGenerating)
                    
                    if !powerEstimate.isEmpty {
                        VStack(alignment: .leading, spacing: 6) {
                            Text(powerEstimate)
                                .font(.headline)
                                .foregroundColor(.green)
                            Text(costEstimate)
                                .font(.subheadline)
                                .foregroundColor(.orange)
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.07))
                        .cornerRadius(16)
                    }
                    
                    if !parts.isEmpty {
                        let grouped = Dictionary(grouping: parts, by: { $0.category })
                        ForEach(grouped.keys.sorted(), id: \.self) { category in
                            VStack(alignment: .leading, spacing: 10) {
                                Text(category)
                                    .font(.headline)
                                    .foregroundColor(.red)
                                    .padding(.top, 8)
                                
                                ForEach(grouped[category] ?? []) { part in
                                    PartRow(part: part)
                                }
                            }
                        }
                    }
                }
                .padding()
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Dreamers")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
    
    private func generate() {
        isGenerating = true
        parts = []
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.3) {
            powerEstimate = "Estimated Power: 620–780 whp on 93 • 750–900+ on E85"
            costEstimate = "Estimated Parts Cost: $16,000 – $28,000"
            
            parts = [
                // Forced Induction
                PartItem(name: "Precision 6266 Gen2 Turbo", manufacturer: "Precision Turbo", price: "$1,950", url: "https://www.summitracing.com/search?keyword=precision+6266", category: "Forced Induction"),
                PartItem(name: "BorgWarner S366 SX-E", manufacturer: "BorgWarner", price: "$1,650", url: "https://www.summitracing.com/search?keyword=borgwarner+s366", category: "Forced Induction"),
                PartItem(name: "Garrett GTX3582R", manufacturer: "Garrett", price: "$2,100", url: "https://www.summitracing.com/search?keyword=garrett+gtx3582", category: "Forced Induction"),
                
                // Headers & Exhaust
                PartItem(name: "Long Tube Headers", manufacturer: "American Racing Headers", price: "$680", url: "https://www.americanmuscle.com/search?q=long+tube+headers+hemi", category: "Exhaust"),
                PartItem(name: "3\" Stainless Cat-Back", manufacturer: "MagnaFlow", price: "$950", url: "https://www.summitracing.com/search?keyword=magnaflow+3+inch+exhaust", category: "Exhaust"),
                PartItem(name: "Borla ATAK Exhaust", manufacturer: "Borla", price: "$1,400", url: "https://www.summitracing.com/search?keyword=borla+atak+hemi", category: "Exhaust"),
                
                // Fuel System
                PartItem(name: "ID1000 Injectors (set of 8)", manufacturer: "Injector Dynamics", price: "$780", url: "https://www.injectordynamics.com/", category: "Fuel System"),
                PartItem(name: "Walbro 450 LPH Pump", manufacturer: "Walbro", price: "$160", url: "https://www.summitracing.com/search?keyword=walbro+450", category: "Fuel System"),
                PartItem(name: "Fuel Rails + Lines", manufacturer: "Aeromotive", price: "$420", url: "https://www.summitracing.com/search?keyword=aeromotive+fuel+rails", category: "Fuel System"),
                
                // Bottom End
                PartItem(name: "Forged Pistons", manufacturer: "Manley", price: "$850", url: "https://www.summitracing.com/search?keyword=manley+pistons+hemi", category: "Bottom End"),
                PartItem(name: "H-Beam Connecting Rods", manufacturer: "Manley", price: "$720", url: "https://www.summitracing.com/search?keyword=manley+rods+hemi", category: "Bottom End"),
                PartItem(name: "Forged Crankshaft", manufacturer: "Callies", price: "$1,800", url: "https://www.summitracing.com/search?keyword=callies+crank+hemi", category: "Bottom End"),
                
                // Cams & Valvetrain
                PartItem(name: "Performance Camshaft", manufacturer: "Crane Cams", price: "$520", url: "https://www.summitracing.com/search?keyword=crane+cams+hemi", category: "Cams & Valvetrain"),
                PartItem(name: "Comp Cams HRT Stage 2", manufacturer: "Comp Cams", price: "$480", url: "https://www.summitracing.com/search?keyword=comp+cams+hemi", category: "Cams & Valvetrain"),
                PartItem(name: "Lunati Voodoo Cam", manufacturer: "Lunati", price: "$450", url: "https://www.summitracing.com/search?keyword=lunati+voodoo+hemi", category: "Cams & Valvetrain"),
                PartItem(name: "Beehive Valve Springs", manufacturer: "Comp Cams", price: "$280", url: "https://www.summitracing.com/search?keyword=comp+cams+beehive+springs", category: "Cams & Valvetrain"),
                
                // Tires & Wheels
                PartItem(name: "Eagle F1 Drag Radial", manufacturer: "Goodyear", price: "$320 ea", url: "https://www.goodyear.com/en_US/tires/drag-radial", category: "Tires & Wheels"),
                PartItem(name: "ET Street Radial", manufacturer: "Mickey Thompson", price: "$280 ea", url: "https://www.mickeythompsontires.com/et-street-radial", category: "Tires & Wheels"),
                PartItem(name: "NT555RII Drag Radial", manufacturer: "Nitto", price: "$310 ea", url: "https://www.nittotire.com/nt555rii", category: "Tires & Wheels"),
                PartItem(name: "Race Star Drag Wheels", manufacturer: "Race Star", price: "$220 ea", url: "https://www.summitracing.com/search?keyword=race+star+wheels", category: "Tires & Wheels"),
                
                // Tuning
                PartItem(name: "MPVI3 Interface", manufacturer: "HP Tuners", price: "$699", url: "https://www.hptuners.com/", category: "Tuning"),
                PartItem(name: "Credits + Tune", manufacturer: "HP Tuners", price: "$150+", url: "https://www.hptuners.com/credits", category: "Tuning"),
                
                // Supporting
                PartItem(name: "Aluminum Radiator", manufacturer: "Mishimoto", price: "$450", url: "https://www.summitracing.com/search?keyword=mishimoto+radiator+ram", category: "Cooling"),
                PartItem(name: "Electric Fan Kit", manufacturer: "Flex-a-lite", price: "$220", url: "https://www.summitracing.com/search?keyword=flex-a-lite+fan", category: "Cooling"),
                PartItem(name: "Catch Can", manufacturer: "Mishimoto", price: "$140", url: "https://www.summitracing.com/search?keyword=mishimoto+catch+can", category: "Supporting")
            ]
            isGenerating = false
        }
    }
}

struct PartRow: View {
    let part: PartItem
    
    var body: some View {
        Button {
            if let url = URL(string: part.url) {
                UIApplication.shared.open(url)
            }
        } label: {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(part.name)
                        .font(.subheadline.bold())
                        .foregroundColor(.white)
                    Text(part.manufacturer)
                        .font(.caption)
                        .foregroundColor(.gray)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 3) {
                    Text(part.price)
                        .font(.subheadline.bold())
                        .foregroundColor(.orange)
                    Image(systemName: "arrow.up.right.square")
                        .font(.caption)
                        .foregroundColor(.gray)
                }
            }
            .padding(12)
            .background(Color.white.opacity(0.06))
            .cornerRadius(12)
        }
    }
}
