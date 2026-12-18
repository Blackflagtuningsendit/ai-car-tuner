import SwiftUI

struct ECUUnlockView: View {
    private let paths: [(title: String, tools: [(name: String, url: String)], detail: String)] = [
        (
            "Credits",
            [("HP Tuners", "https://www.hptuners.com/"), ("EFI Live", "https://www.efilive.com/")],
            "They have HP Tuners or EFI Live. We license the VIN on their tool, keep two copies of the stock file, and write the Street file or Send It in that same software."
        ),
        (
            "Bench unlock",
            [("HP Tuners", "https://www.hptuners.com/"), ("EFI Live", "https://www.efilive.com/")],
            "They have the tool, and the controller still refuses a plug-in write. We quote the bench unlock before the module comes off, open it on their tool, then write the file there."
        ),
        (
            "Map license",
            [
                ("MHD", "https://www.mhdtuning.com/"),
                ("COBB", "https://www.cobbtuning.com/"),
                ("EZ Lynk", "https://www.ezlynk.com/"),
                ("Hondata", "https://www.hondata.com/"),
                ("EcuTek", "https://www.ecutek.com/")
            ],
            "They have that tool. We use their license, back up the stock map, and write the custom file where that software allows it."
        )
    ]

    private let matrix: [(job: String, tools: [(name: String, url: String)], tail: String)] = [
        ("Learn the stack, VAG", [("VW_Flash", "https://github.com/bri3d/VW_Flash")], "(free)"),
        ("General bench, broad coverage", [("PCMFlash", "https://en.pcmflash.ru/"), ("BitBox", "https://bitsoftware.com/bitbox")], ""),
        ("Truck coverage", [("Autotuner", "https://www.autotuner.com/"), ("Flex", "https://www.magicmotorsport.com/en/"), ("CMD", "https://www.flashtec.ch/")], ""),
        ("Checksum correction", [("WinOLS", "https://www.evc.de/en/product/ols/")], "(definitions), or tool-integrated"),
        ("Map editing after unlock", [("WinOLS", "https://www.evc.de/en/product/ols/"), ("ECM Titanium", "https://www.alientech-tools.com/en/ecm-titanium/"), ("TunerPro", "https://www.tunerpro.net/")], ""),
        ("Raw bus work", [("python-can", "https://github.com/hardbyte/python-can"), ("can-utils", "https://github.com/linux-can/can-utils"), ("SavvyCAN", "https://www.savvycan.com/")], "")
    ]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Unlocks")
                        .font(.largeTitle.bold())
                        .foregroundColor(.white)

                    Text("If they already own the tool for that controller, we unlock the VIN on it and write the file in that same software. That is at their own risk. This app does not flash the controller.")
                        .foregroundColor(.gray)

                    ForEach(paths, id: \.title) { path in
                        VStack(alignment: .leading, spacing: 8) {
                            Text(path.title)
                                .font(.headline)
                                .foregroundColor(.red)
                            HStack(spacing: 10) {
                                ForEach(path.tools, id: \.name) { tool in
                                    if let url = URL(string: tool.url) {
                                        Link(tool.name, destination: url)
                                            .font(.subheadline)
                                    }
                                }
                            }
                            Text(path.detail)
                                .foregroundColor(.white)
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.06))
                        .cornerRadius(12)
                    }

                    Text("Tool matrix")
                        .font(.title2.bold())
                        .foregroundColor(.white)
                    Text("Honest version. Each name links to that tool. Unlocking and writing with one is at their own risk.")
                        .foregroundColor(.gray)

                    ForEach(matrix, id: \.job) { row in
                        VStack(alignment: .leading, spacing: 6) {
                            Text(row.job)
                                .font(.headline)
                                .foregroundColor(.white)
                            HStack(spacing: 10) {
                                ForEach(row.tools, id: \.name) { tool in
                                    if let url = URL(string: tool.url) {
                                        Link(tool.name, destination: url)
                                    }
                                }
                            }
                            if !row.tail.isEmpty {
                                Text(row.tail)
                                    .font(.caption)
                                    .foregroundColor(.gray)
                            }
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.06))
                        .cornerRadius(12)
                    }

                    Text("Unlocking and writing on their tool is at their own risk. A wrong file can take out a controller or an engine. If the editor refuses the write and asks for a security unlock, that vehicle is the bench path. Keys and immobilizers stay a locksmith or dealer job.")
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
