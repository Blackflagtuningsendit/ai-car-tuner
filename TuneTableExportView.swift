import SwiftUI

struct TuneRecommendation {
    let engineCombo: String
    let rpmZones: [String]
    let afrTargets: [[String]]
    let timingValues: [[String]]
    let boostByGear: [String]
}

struct TuneTableExportView: View {
    let table: TuneRecommendation
    @State private var showCSV = false
    
    var body: some View {
        VStack(spacing: 0) {
            Picker("View", selection: $showCSV) {
                Text("Table").tag(false)
                Text("CSV").tag(true)
            }
            .pickerStyle(.segmented)
            .padding()
            
            ScrollView {
                if showCSV {
                    Text(generateCSV())
                        .font(.system(.caption, design: .monospaced))
                        .foregroundColor(.green)
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                } else {
                    VStack(alignment: .leading, spacing: 16) {
                        Text(table.engineCombo)
                            .font(.headline)
                            .foregroundColor(.red)
                        
                        Text("TARGET AFR")
                            .font(.caption.bold())
                            .foregroundColor(.gray)
                        simpleGrid(headers: table.rpmZones, rows: table.afrTargets)
                        
                        Text("TIMING (degrees)")
                            .font(.caption.bold())
                            .foregroundColor(.gray)
                        simpleGrid(headers: table.rpmZones, rows: table.timingValues)
                        
                        Text("BOOST BY GEAR")
                            .font(.caption.bold())
                            .foregroundColor(.gray)
                        HStack {
                            ForEach(Array(table.boostByGear.enumerated()), id: \.offset) { i, v in
                                VStack {
                                    Text("G\(i+1)").font(.caption2)
                                    Text(v).font(.caption.bold())
                                }
                                .frame(width: 60)
                                .padding(6)
                                .background(Color.red.opacity(0.3))
                                .cornerRadius(8)
                            }
                        }
                    }
                    .padding()
                    .foregroundColor(.white)
                }
            }
            
            Button("Copy CSV to Clipboard") {
                UIPasteboard.general.string = generateCSV()
            }
            .buttonStyle(.borderedProminent)
            .padding()
        }
        .background(Color.black)
        .navigationTitle("Export Tune")
        .navigationBarTitleDisplayMode(.inline)
    }
    
    private func simpleGrid(headers: [String], rows: [[String]]) -> some View {
        VStack(spacing: 2) {
            HStack(spacing: 2) {
                Text("LOAD").frame(width: 50)
                ForEach(headers, id: \.self) { h in
                    Text(h).frame(width: 50)
                }
            }
            .font(.caption2.bold())
            .foregroundColor(.black)
            .background(Color.red)
            
            ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                HStack(spacing: 2) {
                    ForEach(Array(row.enumerated()), id: \.offset) { i, cell in
                        Text(cell)
                            .frame(width: 50)
                            .background(i == 0 ? Color.gray.opacity(0.3) : Color.white.opacity(0.08))
                    }
                }
                .font(.caption2)
            }
        }
    }
    
    private func generateCSV() -> String {
        var csv = "\(table.engineCombo)\n\nTARGET AFR\n"
        csv += "LOAD," + table.rpmZones.joined(separator: ",") + "\n"
        for row in table.afrTargets { csv += row.joined(separator: ",") + "\n" }
        csv += "\nTIMING\n"
        csv += "LOAD," + table.rpmZones.joined(separator: ",") + "\n"
        for row in table.timingValues { csv += row.joined(separator: ",") + "\n" }
        csv += "\nBOOST BY GEAR\n"
        for (i, v) in table.boostByGear.enumerated() { csv += "GEAR \(i+1),\(v)\n" }
        return csv
    }
}
