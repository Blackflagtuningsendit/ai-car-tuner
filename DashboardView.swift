import SwiftUI

struct DashboardView: View {
    @ObservedObject var obd = OBDManager.shared
    @State private var isLogging = false
    
    var body: some View {
        ZStack {
            LinearGradient(colors: [Color.black, Color(red: 0.05, green: 0.05, blue: 0.08)], startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
            
            ScrollView {
                VStack(spacing: 28) {
                    // Header
                    HStack {
                        VStack(alignment: .leading) {
                            Text("LIVE")
                                .font(.caption.bold())
                                .foregroundColor(.red)
                            Text(obd.isConnected ? "Connected" : "Scanning...")
                                .font(.title2.bold())
                                .foregroundColor(.white)
                        }
                        Spacer()
                        Circle()
                            .fill(obd.isConnected ? Color.green : Color.orange)
                            .frame(width: 14, height: 14)
                            .overlay(Circle().stroke(Color.white.opacity(0.3), lineWidth: 1))
                    }
                    .padding(.horizontal)
                    .padding(.top, 10)
                    
                    // Big RPM
                    VStack(spacing: 2) {
                        Text("\(obd.currentRPM)")
                            .font(.system(size: 92, weight: .black, design: .rounded))
                            .foregroundColor(obd.currentRPM > 6500 ? .red : .white)
                            .shadow(color: obd.currentRPM > 6000 ? .red.opacity(0.6) : .clear, radius: 12)
                        Text("RPM")
                            .font(.subheadline)
                            .foregroundColor(.gray)
                    }
                    
                    // Primary gauges
                    HStack(spacing: 20) {
                        PremiumGauge(title: "BOOST", value: String(format: "%.1f", max(obd.boostPSI, -15)), unit: obd.boostPSI < 0 ? "VAC" : "PSI", warning: obd.boostPSI > 24)
                        PremiumGauge(title: "AFR", value: String(format: "%.1f", obd.afr), unit: "λ", warning: obd.afr < 11.5 || obd.afr > 15.5)
                    }
                    .padding(.horizontal)
                    
                    // Secondary
                    HStack(spacing: 16) {
                        PremiumGauge(title: "SPEED", value: "\(obd.vehicleSpeed)", unit: "MPH", warning: false)
                        PremiumGauge(title: "CLT", value: "\(obd.coolantTemp)", unit: "°F", warning: obd.coolantTemp > 220)
                        PremiumGauge(title: "KNOCK", value: "\(obd.knockCount)", unit: "", warning: obd.knockCount > 0)
                    }
                    .padding(.horizontal)
                    
                    // Logging button
                    Button(action: { isLogging.toggle() }) {
                        Label(isLogging ? "Stop Log" : "Start Log", systemImage: isLogging ? "stop.circle.fill" : "record.circle")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .padding()
                            .background(isLogging ? Color.red : Color.white.opacity(0.12))
                            .foregroundColor(isLogging ? .white : .white)
                            .cornerRadius(14)
                    }
                    .padding(.horizontal)
                    .padding(.bottom, 30)
                }
            }
        }
        .onAppear { obd.startScanning() }
    }
}

struct PremiumGauge: View {
    let title: String
    let value: String
    let unit: String
    let warning: Bool
    
    var body: some View {
        VStack(spacing: 8) {
            Text(title)
                .font(.caption.bold())
                .foregroundColor(.gray)
            Text(value)
                .font(.system(size: 38, weight: .bold, design: .rounded))
                .foregroundColor(warning ? .red : .white)
            Text(unit)
                .font(.caption2)
                .foregroundColor(.gray)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 18)
        .background(Color.white.opacity(0.06))
        .cornerRadius(16)
        .overlay(
            RoundedRectangle(cornerRadius: 16)
                .stroke(warning ? Color.red.opacity(0.6) : Color.white.opacity(0.08), lineWidth: 1)
        )
    }
}
