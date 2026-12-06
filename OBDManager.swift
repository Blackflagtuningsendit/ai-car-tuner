import Foundation
import CoreBluetooth
import Combine

class OBDManager: NSObject, ObservableObject {
    static let shared = OBDManager()
    
    @Published var isConnected = false
    @Published var currentRPM: Int = 0
    @Published var boostPSI: Double = 0
    @Published var afr: Double = 14.7
    @Published var knockCount: Int = 0
    @Published var vehicleSpeed: Int = 0
    @Published var coolantTemp: Int = 0
    @Published var oilTemp: Int = 0
    
    private var centralManager: CBCentralManager!
    private var peripheral: CBPeripheral?
    private var writeCharacteristic: CBCharacteristic?
    private var notifyCharacteristic: CBCharacteristic?
    
    private let serviceUUID = CBUUID(string: "FFF0")
    private let writeUUID   = CBUUID(string: "FFF1")
    private let notifyUUID  = CBUUID(string: "FFF2")
    
    private var pollingTimer: Timer?
    
    override init() {
        super.init()
        centralManager = CBCentralManager(delegate: self, queue: .main)
    }
    
    func startScanning() {
        guard centralManager.state == .poweredOn else { return }
        centralManager.scanForPeripherals(withServices: [serviceUUID])
    }
    
    func disconnect() {
        if let p = peripheral {
            centralManager.cancelPeripheralConnection(p)
        }
        pollingTimer?.invalidate()
        isConnected = false
    }
    
    private func sendCommand(_ command: String) {
        guard let char = writeCharacteristic,
              let data = (command + "\r").data(using: .utf8) else { return }
        peripheral?.writeValue(data, for: char, type: .withResponse)
    }
    
    private func startPolling() {
        pollingTimer?.invalidate()
        pollingTimer = Timer.scheduledTimer(withTimeInterval: 0.12, repeats: true) { [weak self] _ in
            self?.sendCommand("010C") // RPM
            self?.sendCommand("010B") // MAP
            self?.sendCommand("010D") // Speed
            self?.sendCommand("0105") // Coolant
        }
    }
    
    private func parseResponse(_ response: String) {
        let clean = response.replacingOccurrences(of: " ", with: "").uppercased()
        
        if clean.hasPrefix("410C"), clean.count >= 8 {
            let hex = String(clean.dropFirst(4).prefix(4))
            if let value = Int(hex, radix: 16) {
                DispatchQueue.main.async { self.currentRPM = value / 4 }
            }
        }
        
        if clean.hasPrefix("410B"), clean.count >= 6 {
            let hex = String(clean.dropFirst(4).prefix(2))
            if let kPa = Int(hex, radix: 16) {
                let psi = Double(kPa - 101) * 0.145038
                DispatchQueue.main.async { self.boostPSI = psi }
            }
        }
        
        if clean.hasPrefix("410D"), clean.count >= 6 {
            let hex = String(clean.dropFirst(4).prefix(2))
            if let speed = Int(hex, radix: 16) {
                DispatchQueue.main.async { self.vehicleSpeed = speed }
            }
        }
        
        if clean.hasPrefix("4105"), clean.count >= 6 {
            let hex = String(clean.dropFirst(4).prefix(2))
            if let raw = Int(hex, radix: 16) {
                let tempF = Int(Double(raw) - 40)
                DispatchQueue.main.async { self.coolantTemp = tempF }
            }
        }
    }
}

extension OBDManager: CBCentralManagerDelegate, CBPeripheralDelegate {
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        if central.state == .poweredOn { startScanning() }
    }
    
    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral, advertisementData: [String : Any], rssi RSSI: NSNumber) {
        let name = (peripheral.name ?? "").uppercased()
        if name.contains("OBD") || name.contains("MX") || name.contains("ELM") || name.contains("VLINK") {
            self.peripheral = peripheral
            central.stopScan()
            central.connect(peripheral)
        }
    }
    
    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        peripheral.delegate = self
        peripheral.discoverServices([serviceUUID])
        DispatchQueue.main.async { self.isConnected = true }
    }
    
    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        DispatchQueue.main.async {
            self.isConnected = false
            self.startScanning()
        }
    }
    
    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard let service = peripheral.services?.first else { return }
        peripheral.discoverCharacteristics([writeUUID, notifyUUID], for: service)
    }
    
    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        for char in service.characteristics ?? [] {
            if char.uuid == writeUUID { writeCharacteristic = char }
            if char.uuid == notifyUUID {
                notifyCharacteristic = char
                peripheral.setNotifyValue(true, for: char)
            }
        }
        sendCommand("ATZ")
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
            self.sendCommand("ATE0")
            self.sendCommand("ATL0")
            self.sendCommand("ATSP0")
            self.startPolling()
        }
    }
    
    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        guard let data = characteristic.value,
              let response = String(data: data, encoding: .utf8) else { return }
        parseResponse(response)
    }
}
