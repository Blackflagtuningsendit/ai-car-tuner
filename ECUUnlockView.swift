import SwiftUI

struct ECUUnlockView: View {
    private let paths: [(title: String, tool: String, detail: String)] = [
        (
            "Credits",
            "HP Tuners or EFI Live",
            "GM, Ford, and Mopar the editor already writes over the plug. Buy the credits from the vendor for this VIN, read the stock file twice, then book a Street file or Send It."
        ),
        (
            "Bench unlock",
            "Licensed PCM unlock, then credits",
            "Locked late trucks and any controller that refuses a plug-in write. Quoted from the VIN before the module comes off. The method stays with the licensed tool."
        ),
        (
            "Map license",
            "MHD, COBB, EZ Lynk, Hondata, EcuTek",
            "Buy the per-vehicle license from that vendor and back up the stock map in their software. We review the log or write where that tool allows a custom file."
        )
    ]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Unlocks")
                        .font(.largeTitle.bold())
                        .foregroundColor(.white)

                    Text("This app does not unlock a controller. Credits and map licenses are bought from the tool vendor. We do not resell their definitions.")
                        .foregroundColor(.gray)

                    ForEach(paths, id: \.title) { path in
                        VStack(alignment: .leading, spacing: 8) {
                            Text(path.title)
                                .font(.headline)
                                .foregroundColor(.red)
                            Text(path.tool)
                                .font(.subheadline)
                                .foregroundColor(.orange)
                            Text(path.detail)
                                .foregroundColor(.white)
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.06))
                        .cornerRadius(12)
                    }

                    Text("If the editor refuses the write and asks for a security unlock, that vehicle is the bench path. Keys and immobilizers stay a locksmith or dealer job.")
                        .font(.caption)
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
                }
                .padding()
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Unlock")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
}
