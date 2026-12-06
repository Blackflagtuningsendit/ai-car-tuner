import SwiftUI

struct KeyProgrammingView: View {
    @State private var isUnlocked = false
    @State private var keyCount = 2
    @State private var status = "Ready to program"
    @State private var programming = false
    
    var body: some View {
        NavigationStack {
            VStack(spacing: 28) {
                Image(systemName: "key.fill")
                    .font(.system(size: 70))
                    .foregroundColor(.yellow)
                    .padding(.top, 30)
                
                Text("Key Programming")
                    .font(.largeTitle.bold())
                
                Text(status)
                    .foregroundColor(.gray)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal)
                
                if !isUnlocked {
                    Button("Unlock Key Functions") {
                        isUnlocked = true
                        status = "Key programming unlocked"
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.red)
                } else {
                    VStack(spacing: 16) {
                        Text("Current keys: \(keyCount)")
                            .font(.title3)
                        
                        Button("Add New Key") {
                            programKey()
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(programming)
                        
                        Button("Delete All Keys") {
                            status = "All keys deleted. Re-program required."
                            keyCount = 0
                        }
                        .foregroundColor(.red)
                        
                        Button("Sync Remote") {
                            status = "Remote synced successfully"
                        }
                    }
                }
                
                Spacer()
                
                Text("Works with compatible Chrysler / Ram / Jeep modules.\nRequires proper interface and unlocked ECU.")
                    .font(.caption)
                    .foregroundColor(.gray)
                    .multilineTextAlignment(.center)
                    .padding()
            }
            .frame(maxWidth: .infinity)
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Keys")
            .navigationBarTitleDisplayMode(.inline)
            .preferredColorScheme(.dark)
        }
    }
    
    private func programKey() {
        programming = true
        status = "Programming key... Insert key and turn ignition."
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) {
            keyCount += 1
            status = "Key added successfully. Total: \(keyCount)"
            programming = false
        }
    }
}
