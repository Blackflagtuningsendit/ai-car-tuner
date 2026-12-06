import SwiftUI

struct ECUUnlockView: View {
    @State private var isUnlocked = false
    @State private var key = ""
    @State private var showPresets = false
    
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 28) {
                    Image(systemName: isUnlocked ? "lock.open.fill" : "lock.shield.fill")
                        .font(.system(size: 72))
                        .foregroundColor(isUnlocked ? .green : .red)
                        .padding(.top, 30)
                    
                    Text(isUnlocked ? "FULL ACCESS" : "ECU LOCKED")
                        .font(.largeTitle.bold())
                        .foregroundColor(.white)
                    
                    Text(isUnlocked
                         ? "You can write maps, change timing, fuel, boost, and VVT."
                         : "Enter a God Mode key or purchase access to unlock write capability.")
                        .multilineTextAlignment(.center)
                        .foregroundColor(.gray)
                        .padding(.horizontal)
                    
                    if !isUnlocked {
                        TextField("Unlock Key", text: $key)
                            .textFieldStyle(.roundedBorder)
                            .padding(.horizontal, 40)
                        
                        Button("Unlock Now") {
                            if key.lowercased() == "sendit" || key.count >= 10 {
                                withAnimation { isUnlocked = true }
                            }
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.red)
                        
                        Button("Get God Mode Key") {
                            if let url = URL(string: "https://www.hptuners.com") {
                                UIApplication.shared.open(url)
                            }
                        }
                        .foregroundColor(.orange)
                    } else {
                        VStack(alignment: .leading, spacing: 14) {
                            FeatureRow(text: "Timing maps — writable")
                            FeatureRow(text: "Fuel / VE tables — writable")
                            FeatureRow(text: "Boost-by-gear — unlocked")
                            FeatureRow(text: "VVT tables — unlocked")
                            FeatureRow(text: "Send-It presets available")
                        }
                        .padding()
                        
                        Button("Send It Presets") {
                            showPresets = true
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.orange)
                    }
                }
                .frame(maxWidth: .infinity)
                .padding(.bottom, 40)
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Unlock")
            .navigationBarTitleDisplayMode(.inline)
            .sheet(isPresented: $showPresets) {
                SendItPresetsView()
            }
        }
    }
}

struct FeatureRow: View {
    let text: String
    var body: some View {
        Label(text, systemImage: "checkmark.circle.fill")
            .foregroundColor(.green)
    }
}

struct SendItPresetsView: View {
    var body: some View {
        NavigationStack {
            List {
                PresetRow(title: "+2 PSI Everywhere", subtitle: "Safe street boost bump")
                PresetRow(title: "+3° Timing", subtitle: "Aggressive but clean")
                PresetRow(title: "E85 Aggressive", subtitle: "Max power on ethanol")
                PresetRow(title: "Tow Mode", subtitle: "Safer timing and boost")
            }
            .navigationTitle("Send It")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
}

struct PresetRow: View {
    let title: String
    let subtitle: String
    var body: some View {
        VStack(alignment: .leading) {
            Text(title).font(.headline)
            Text(subtitle).font(.caption).foregroundColor(.gray)
        }
        .padding(.vertical, 4)
    }
}
