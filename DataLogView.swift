import SwiftUI

struct DataLogView: View {
    @State private var logs: [String] = [
        "Log_2026-12-04_09:12 — 3rd gear pull",
        "Log_2026-12-03_18:44 — Highway cruise",
        "Log_2026-12-02_14:21 — WOT to 120"
    ]
    
    var body: some View {
        NavigationStack {
            List {
                Section("Saved Logs") {
                    ForEach(logs, id: \.self) { log in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(log)
                                .foregroundColor(.white)
                            Text("Tap to view / send to AI")
                                .font(.caption)
                                .foregroundColor(.gray)
                        }
                        .padding(.vertical, 4)
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .background(Color.black)
            .navigationTitle("Data Logs")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
}
