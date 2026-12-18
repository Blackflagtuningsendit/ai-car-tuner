import SwiftUI

struct ContentView: View {
    var body: some View {
        TabView {
            HomeView()
                .tabItem { Label("Home", systemImage: "house.fill") }
            
            DashboardView()
                .tabItem { Label("Live", systemImage: "gauge.with.dots.needle.67percent") }
            
            PerformanceView()
                .tabItem { Label("Perf", systemImage: "speedometer") }
            
            PowerCurvesView()
                .tabItem { Label("Curves", systemImage: "chart.xyaxis.line") }
            
            PIDGraftingView()
                .tabItem { Label("PIDs", systemImage: "waveform.path.ecg") }
            
            ModSimulatorView()
                .tabItem { Label("Mods", systemImage: "wrench.adjustable") }
            
            LegalTuningGuideView()
                .tabItem { Label("Guide", systemImage: "checkmark.shield") }

            ECUUnlockView()
                .tabItem { Label("Unlock", systemImage: "lock.open") }

            SportCompactView()
                .tabItem { Label("Compacts", systemImage: "car.fill") }
            
            AdvancedDiagnosticsView()
                .tabItem { Label("Diag", systemImage: "wrench.and.screwdriver") }
            
            AITuneAdvisorView()
                .tabItem { Label("AI Tune", systemImage: "brain.head.profile") }
            
            KeyProgrammingView()
                .tabItem { Label("Keys", systemImage: "key.fill") }
            
            DreamBuildView()
                .tabItem { Label("Dreamers", systemImage: "sparkles") }
            
            CommunityView()
                .tabItem { Label("Builds", systemImage: "person.3.fill") }
        }
        .tint(.red)
    }
}
