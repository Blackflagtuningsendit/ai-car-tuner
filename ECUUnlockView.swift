import SwiftUI

struct ECUUnlockView: View {
    private let paths: [(title: String, tools: [(name: String, url: String)], detail: String)] = [
        (
            "Credits",
            [("HP Tuners", "https://www.hptuners.com/"), ("EFI Live", "https://www.efilive.com/")],
            "They have HP Tuners or EFI Live. They license the VIN themselves. Black Flag Tuning does not perform that unlock. They save the read, or on a virtual-read family they match the calibration or supply the original. We write the Street file or Send It for that software."
        ),
        (
            "Bench unlock",
            [("HP Tuners", "https://www.hptuners.com/"), ("EFI Live", "https://www.efilive.com/")],
            "They have the tool, and it still refuses a plug-in write. They unlock it themselves. We do not open the module. It is research, and it is at their own risk. When the tool will take a file, we write the tune for it."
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
            "They have that tool and they hold the license. Black Flag Tuning does not perform that unlock. They back up the stock map. We write the custom file for that software."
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

    private let families: [(family: String, mcu: String, entry: String, lock: String, read: String)] = [
        ("GM E38/E67 (LS2/LS3/LS7)", "MPC563/564", "BDM Nexus", "seed/key + segment password", "bench, works"),
        ("GM E92/E90 (Gen V LT)", "NXP MPC57xx", "boot pin", "password, tamper bit", "virtual only"),
        ("Ford Spanish Oak", "ST/MPC", "FEPS 18V", "password", "bench, partial"),
        ("Ford Copperhead (5.0)", "TC1766", "FEPS 18V + GPT", "password", "bench, partial"),
        ("Ford MG1CS (2018+)", "TC3xx", "GPT", "server unlock", "virtual only"),
        ("Dodge NGC4/GPEC2/GPEC2A", "MPC5xxx", "boot pin", "SKIM + password", "virtual only"),
        ("Dodge GPEC3 (2021+)", "—", "boot pin", "server unlock", "virtual only"),
        ("Cummins CM2350/CM2450", "TC17xx", "bench harness", "tuning protection + Cummins server", "virtual only"),
        ("Duramax L5P/L5D", "TC17xx", "bench", "Bosch password", "virtual only"),
        ("Powerstroke 6.7", "TC17xx", "bench", "Bosch password", "virtual only")
    ]

    private let relearns: [(family: String, items: String)] = [
        ("GM", "Crank relearn, throttle body relearn, transmission adaptive reset."),
        ("Ford", "KAM reset, misfire monitor neutral profile correction. PATS is an immobilizer relearn, separate from the flash."),
        ("Dodge", "Adaptive memory clear. A SKIM relearn stays a locksmith or dealer job."),
        ("Cummins, Duramax, Power Stroke", "Fuel-system prime, DPF regen request, injector trim verify.")
    ]

    private let marketTools: [(name: String, url: String)] = [
        ("HP Tuners", "https://www.hptuners.com/"),
        ("EFI Live", "https://www.efilive.com/"),
        ("SCT", "https://www.sctflash.com/"),
        ("EZ Lynk", "https://www.ezlynk.com/"),
        ("DiabloSport", "https://www.diablosport.com/")
    ]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Unlocks")
                        .font(.largeTitle.bold())
                        .foregroundColor(.white)

                    Text("If the customer already owns the tool, we write the calibration for that tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. The unlock notes are for research only, and using them is at the customer's own risk. This app does not flash the controller.")
                        .foregroundColor(.gray)
                    if let notes = URL(string: "https://blackflagtuning.com/UNLOCKING.md") {
                        Link("Research notes", destination: notes)
                    }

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
                    Text("Each name links to that tool. We write the calibration for the customer's tool. The customer performs any unlock in their own tool, at their own risk. Black Flag Tuning does not perform unlocks.")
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

                    Text("American families")
                        .font(.title2.bold())
                        .foregroundColor(.white)
                    Text("The hard market. The most locked, the most litigated, and the least bench-readable. Virtual read is mandatory except on the oldest GM and Ford families. Only E38/E67 gives a genuine original off the module. Spanish Oak and Copperhead are a partial bench read. Everything else is identify, then fetch. HP Tuners holds patents here and enforces them. EFI Live, SCT, EZ Lynk, and DiabloSport cover the rest. The write stays in the tool they already own.")
                        .foregroundColor(.gray)
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 108), alignment: .leading)], alignment: .leading, spacing: 8) {
                        ForEach(marketTools, id: \.name) { tool in
                            if let url = URL(string: tool.url) {
                                Link(tool.name, destination: url)
                                    .font(.subheadline)
                            }
                        }
                    }

                    ForEach(families, id: \.family) { row in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(row.family)
                                .font(.headline)
                                .foregroundColor(.white)
                            Text(row.read)
                                .font(.subheadline.bold())
                                .foregroundColor(.red)
                            Text("\(row.mcu) · \(row.entry)")
                                .font(.caption)
                                .foregroundColor(.gray)
                            Text(row.lock)
                                .font(.caption)
                                .foregroundColor(.gray)
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.06))
                        .cornerRadius(12)
                    }

                    Text("Stock library")
                        .font(.title2.bold())
                        .foregroundColor(.white)
                    Text("The library is the product. A stock file gets in three ways: an OEM file we obtained legitimately, a file the customer supplies that waits on a hash check and a review, or a crowd submission that needs a verification vote. An unverified file is never written. If there is no match, they supply the original. Where their tool can take a partial read, that partial is the check before a write.")
                        .foregroundColor(.white)

                    Text("What stays in the tool")
                        .font(.title2.bold())
                        .foregroundColor(.white)
                    Text("Seed, key, and a vendor server unlock stay inside HP Tuners, EFI Live, SCT, EZ Lynk, or DiabloSport. This app does not compute a key, store a seed, or stand in for that server. Ford PATS is the immobilizer, not the flash gate. A Dodge flash can set a SKIM fault. We warn, we leave the immobilizer alone, and the relearn is a locksmith or dealer job. Checksums, the CVN a dealer reads, and the anti-tuning flag are the tool's job. If the tool cannot account for a region we changed, the write does not happen. The transmission controller is its own job: GM T43/T87/T93, Ford 6R/10R, Dodge 8HP, and the Allison behind a Cummins. We never write the engine and the transmission in one pass. The harness sequence stays in the licensed tool. This app does not drive it.")
                        .foregroundColor(.white)

                    Text("After the write")
                        .font(.title2.bold())
                        .foregroundColor(.white)
                    Text("A reflash trips these. They get done in their tool, or at the dealer, at their own risk.")
                        .foregroundColor(.gray)
                    ForEach(relearns, id: \.family) { row in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(row.family)
                                .font(.headline)
                                .foregroundColor(.white)
                            Text(row.items)
                                .foregroundColor(.white)
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.06))
                        .cornerRadius(12)
                    }

                    Text("We write the calibration for the customer's tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. These unlock notes are for research only. Disclaimer: The customer performs the unlock at their own risk. An incorrect unlock or an incorrect file can damage a controller or an engine. If the editor refuses the write and asks for a security unlock, the customer handles that in their own tool. Black Flag Tuning does not perform security unlocks. Keys and immobilizers stay a locksmith or dealer job.")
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
