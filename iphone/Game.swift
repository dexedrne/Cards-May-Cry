import SwiftUI
import AVFoundation
import GameController

@MainActor
final class Game: NSObject, ObservableObject {
    @Published var frame: CGImage?
    @Published var ready = false
    @Published var paused = false
    @Published var message: String?
    var input = Input()

    private func gamepad() -> UInt16 {
        guard let pad = GCController.controllers().lazy.compactMap({ $0.extendedGamepad }).first else { return 0 }
        let stick = pad.leftThumbstick
        let digital = Input.direction(pad.dpad.xAxis.value, pad.dpad.yAxis.value)
        var mask = digital != 0 ? digital : Input.direction(stick.xAxis.value, stick.yAxis.value)
        if pad.buttonA.isPressed { mask |= 256 }
        if pad.buttonB.isPressed { mask |= 1 }
        if pad.leftShoulder.isPressed || pad.buttonY.isPressed { mask |= 1024 }
        if pad.rightShoulder.isPressed || pad.buttonX.isPressed { mask |= 2048 }
        if pad.leftTrigger.isPressed { mask = (mask & ~32) | 16 | 2048 }
        if pad.rightTrigger.isPressed { mask = (mask & ~16) | 32 | 2048 }
        if pad.buttonMenu.isPressed { mask |= 8 }
        if pad.buttonOptions?.isPressed == true { mask |= 4 }
        return mask
    }
    private var link: CADisplayLink?
    private var audio: AVAudioEngine?
    private var lastTime = 0.0, pending = 0.0
    private var checkpoint = 0
    private var saved = Data()
    private let slot = URL.documentsDirectory.appending(path: "CardsMayCry.srm")
    private let cache = URL.applicationSupportDirectory.appending(path: "Action.gba")

    func restore() {
        if !ready && FileManager.default.fileExists(atPath: cache.path) { open(cache) }
    }

    func open(_ url: URL) {
        guard !ready else { return }
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        do {
            let (rom, upgraded) = try Cartridge.load(url)
            if FileManager.default.fileExists(atPath: slot.path) {
                guard try slot.resourceValues(forKeys: [.fileSizeKey]).fileSize == 32768 else { throw CartridgeError.save }
                saved = try Data(contentsOf: slot)
                guard saved.count == 32768 else { throw CartridgeError.save }
            } else { saved = Data() }
            if url != cache || upgraded {
                var dir = cache.deletingLastPathComponent()
                try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
                var values = URLResourceValues()
                values.isExcludedFromBackup = true
                try dir.setResourceValues(values)
                try rom.write(to: cache, options: .atomic)
            }
            let ok = rom.withUnsafeBytes { r in
                saved.withUnsafeBytes { s in
                    cmc_open(r.bindMemory(to: UInt8.self).baseAddress, r.count,
                             s.bindMemory(to: UInt8.self).baseAddress, s.count)
                }
            }
            guard ok else { throw CartridgeError.engine }
            ready = true
            configureAudio()
            resume()
        } catch { message = error.localizedDescription }
    }

    private func configureAudio() {
        let engine = AVAudioEngine()
        guard let format = AVAudioFormat(standardFormatWithSampleRate: cmc_rate(), channels: 2) else { return }
        let node = AVAudioSourceNode(format: format) { _, _, frames, buffers in
            let pair = UnsafeMutableAudioBufferListPointer(buffers)
            guard pair.count == 2, let l = pair[0].mData, let r = pair[1].mData else { return kAudio_ParamError }
            cmc_sound(l.assumingMemoryBound(to: Float.self), r.assumingMemoryBound(to: Float.self), frames)
            return noErr
        }
        engine.attach(node)
        engine.connect(node, to: engine.mainMixerNode, format: format)
        audio = engine
    }

    private func flush() {
        guard let ptr = cmc_save() else { return }
        let data = Data(bytes: ptr, count: 32768)
        guard data != saved else { return }
        do {
            if !saved.isEmpty && !FileManager.default.fileExists(atPath: slot.path) { throw CartridgeError.save }
            if FileManager.default.fileExists(atPath: slot.path) {
                guard try Data(contentsOf: slot) == saved else { throw CartridgeError.save }
            }
            try data.write(to: slot, options: .atomic)
            saved = data
        } catch {
            stop()
            message = "Save write paused. Check storage and any changes to CardsMayCry.srm in Files. " + error.localizedDescription
        }
    }

    private func stop() {
        link?.invalidate()
        link = nil
        input = Input()
        audio?.pause()
        paused = true
        UIApplication.shared.isIdleTimerDisabled = false
    }

    func pause() {
        guard ready else { return }
        stop()
        flush()
    }

    func resume() {
        guard ready, link == nil else { return }
        paused = false
        lastTime = 0
        pending = 0
        do { try audio?.start() } catch { message = "Audio unavailable. Pause and resume to retry." }
        UIApplication.shared.isIdleTimerDisabled = true
        let timer = CADisplayLink(target: self, selector: #selector(render(_:)))
        timer.preferredFramesPerSecond = 60
        timer.add(to: .main, forMode: .common)
        link = timer
    }

    @objc private func render(_ timer: CADisplayLink) {
        let interval = 4389.0 / 262144.0
        pending += lastTime == 0 ? interval : min(3 * interval, timer.timestamp - lastTime)
        lastTime = timer.timestamp
        guard pending >= interval else { return }
        let pad = gamepad()
        while pending >= interval {
            pending -= interval
            cmc_run(input.frame(controller: pad))
            checkpoint += 1
        }
        if checkpoint >= 60 { checkpoint = 0; flush() }
        guard let p = cmc_pixels(),
              let provider = CGDataProvider(data: Data(bytes: p, count: 240*160*4) as CFData) else { return }
        frame = CGImage(width: 240, height: 160, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: 960,
                        space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue),
                        provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)
    }
}
