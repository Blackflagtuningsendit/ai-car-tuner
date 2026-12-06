import SwiftUI

struct HomeView: View {
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("AI CAR TUNER")
                            .font(.system(size: 32, weight: .black))
                            .foregroundColor(.white)
                        Text("Deep diagnostics • Key programming • True AI tunes")
                            .foregroundColor(.gray)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal)
                    
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 14) {
                        HomeCard(title: "Live Data", subtitle: "Real-time gauges", icon: "gauge", color: .red)
                        HomeCard(title: "Performance", subtitle: "G-Force & 0-60", icon: "speedometer", color: .orange)
                        HomeCard(title: "Power Curves", subtitle: "Before / After", icon: "chart.xyaxis.line", color: .cyan)
                        HomeCard(title: "PID Grafting", subtitle: "Overlay live data", icon: "waveform.path.ecg", color: .green)
                        HomeCard(title: "Diagnostics", subtitle: "Before / After codes", icon: "wrench.and.screwdriver", color: .yellow)
                        HomeCard(title: "Mod Simulator", subtitle: "Heads • Cam • Intake", icon: "wrench.adjustable", color: .purple)
                        HomeCard(title: "True AI Tune", subtitle: "Full recommendations", icon: "brain", color: .cyan)
                        HomeCard(title: "Key Programming", subtitle: "Add / delete keys", icon: "key.fill", color: .yellow)
                        HomeCard(title: "True AI Tune", subtitle: "Full recommendations", icon: "brain", color: .cyan)
                        HomeCard(title: "Dream Build", subtitle: "Parts + power", icon: "sparkles", color: .green)
                        HomeCard(title: "Community", subtitle: "Post builds", icon: "person.3", color: .purple)
                    }
                    .padding(.horizontal)
                }
                .padding(.top)
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Home")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
}

struct HomeCard: View {
    let title: String
    let subtitle: String
    let icon: String
    let color: Color
    
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Image(systemName: icon)
                .font(.title2)
                .foregroundColor(color)
            Text(title)
                .font(.headline)
                .foregroundColor(.white)
            Text(subtitle)
                .font(.caption)
                .foregroundColor(.gray)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
        .background(Color.white.opacity(0.06))
        .cornerRadius(16)
    }
}
