import SwiftUI
import AVFoundation
import GameController

@MainActor
final class Game: NSObject, ObservableObject {
    @Published var frame: CGImage?
    @Published var ready = false
    @Published var paused = false
    @Published var message: String?
    @Published private(set) var roxas = UserDefaults.standard.object(forKey: "roxas") as? Bool ?? true
    var input = Input()
    private(set) var titleFade: UInt32 = 0
    private(set) var backdrop: UIImage?
    private(set) var titleSprite: UIImage?
    private(set) var titleStep = 0
    private(set) var portrait = CMCPortrait()
    let portraits: [CGImage] = {
        guard let sheet = UIImage(named: "RoxasHP")?.cgImage,
              sheet.width == 192, sheet.height == 64 else { return [] }
        return (0..<3).compactMap { i in
            sheet.cropping(to: CGRect(x: i * 64, y: 0, width: 64, height: 64))
        }
    }()

    @Published private(set) var voiceCount = 0

    private func loadVoices() {
        cmc_clear_voices()
        var loaded = 0
        for i in 1...6 {
            guard let clip = Cartridge.voice(i, roots: [.documentsDirectory, Bundle.main.bundleURL]) else { continue }
            clip.withUnsafeBytes { cmc_add_voice($0.baseAddress, $0.count) }
            loaded += 1
        }
        voiceCount = loaded
    }

    func reloadExtras() {
        guard ready, paused, roxas else { return }
        if backdrop != nil, let image = loadBackdrop() { backdrop = image }
        loadVoices()
    }

    private func loadBackdrop() -> UIImage? {
        for root in [URL.documentsDirectory, Bundle.main.bundleURL] {
            if let sprite = UIImage(contentsOfFile: root.appending(path: "RoxasFloat.png").path),
               [TitleFloat.classic, TitleFloat.tall].contains(sprite.size),
               let sky = UIImage(named: "Twilight") {
                titleSprite = sprite
                return sky
            }
        }
        for root in [URL.documentsDirectory, Bundle.main.bundleURL] {
            if let image = UIImage(contentsOfFile: root.appending(path: "RoxasTitle.png").path),
               image.size == CGSize(width: 1040, height: 1600) {
                titleSprite = nil
                return image
            }
        }
        return nil
    }

    @Published private(set) var controllerActive = false
    private var connected: Bool?
    private var waitForRelease = false

    static var controller: GCController? {
        GCController.controllers().first { $0.extendedGamepad != nil }
    }

    private func gamepad() -> UInt16 {
        let pad = Self.controller?.extendedGamepad
        if connected != (pad != nil) {
            connected = pad != nil
            print(pad == nil ? "CMC gamepad offline" : "CMC gamepad connected")
        }
        guard let pad else {
            if controllerActive { controllerActive = false }
            waitForRelease = false
            return 0
        }
        let mask = Self.read(pad)
        if waitForRelease {
            if mask == 0 { waitForRelease = false }
            return 0
        }
        if mask != 0 && !controllerActive { controllerActive = true }
        return mask
    }

    static func read(_ pad: GCExtendedGamepad) -> UInt16 {
        let stick = pad.leftThumbstick
        let digital = Input.direction(pad.dpad.xAxis.value, pad.dpad.yAxis.value)
        var mask = digital != 0 ? digital : Input.direction(stick.xAxis.value, stick.yAxis.value)
        if pad.buttonA.isPressed { mask |= 256 }
        if pad.buttonB.isPressed { mask |= 1 }
        if pad.leftShoulder.isPressed || pad.leftTrigger.isPressed || pad.buttonY.isPressed { mask |= 1024 }
        if pad.rightShoulder.isPressed || pad.rightTrigger.isPressed || pad.buttonX.isPressed { mask |= 2048 }
        if pad.buttonMenu.isPressed { mask |= 8 }
        if pad.buttonOptions?.isPressed == true { mask |= 4 }
        return Input.combat(mask, battle: cmc_battle().cure != CureField,
                            cure: pad.leftThumbstickButton?.isPressed == true,
                            drive: pad.rightThumbstickButton?.isPressed == true,
                            rightY: pad.rightThumbstick.yAxis.value)
    }
    private var link: CADisplayLink?
    private var audio: AVAudioEngine?
    private var lastTime = 0.0, pending = 0.0
    private var checkpoint = 0
    private var saved = Data()
    private let slot = URL.documentsDirectory.appending(path: "CardsMayCry.srm")
    private let cache = URL.applicationSupportDirectory.appending(path: "Action.gba")

    func restore() {
        guard !ready else { return }
        if FileManager.default.fileExists(atPath: cache.path) {
            open(cache)
        } else if let game = Bundle.main.url(forResource: "Action", withExtension: "gba") {
            open(game, starter: Bundle.main.url(forResource: "Starter", withExtension: "srm"))
        }
    }

    func changeFighter() {
        guard ready, paused else { return }
        flush()
        guard message == nil else { return }
        let previous = roxas
        ready = false
        roxas.toggle()
        open(cache)
        if ready {
            UserDefaults.standard.set(roxas, forKey: "roxas")
        } else {
            roxas = previous
            open(cache)
        }
    }

    func open(_ url: URL, starter: URL? = nil) {
        guard !ready else { return }
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        do {
            let (rom, upgraded) = try Cartridge.load(url)
            saved = try Cartridge.loadSave(slot, starter: starter)
            if url != cache || upgraded {
                var dir = cache.deletingLastPathComponent()
                try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
                var values = URLResourceValues()
                values.isExcludedFromBackup = true
                try dir.setResourceValues(values)
                try rom.write(to: cache, options: .atomic)
            }
            // The verified base remains in cache so switching never rewrites the cartridge.
            var playable = rom
            titleFade = 0
            titleStep = 0
            titleSprite = nil
            portrait = CMCPortrait()
            backdrop = roxas ? loadBackdrop() : nil
            if roxas {
                guard let bps = Bundle.main.url(forResource: "Roxas", withExtension: "bps"),
                      let hash = Bundle.main.url(forResource: "roxas", withExtension: "sha256") else {
                    throw CartridgeError.patch
                }
                try Cartridge.apply(Data(contentsOf: bps), to: &playable)
                let expected = try String(contentsOf: hash, encoding: .utf8).trimmingCharacters(in: .whitespacesAndNewlines)
                guard Cartridge.digest(playable) == expected else { throw CartridgeError.patch }
                if portraits.count == 3 {
                    playable.withUnsafeMutableBytes { data in
                        cmc_prepare_portraits(data.bindMemory(to: UInt8.self).baseAddress, data.count)
                    }
                }
                if backdrop != nil { Cartridge.titleBackdrop(&playable) }
            }
            let ok = playable.withUnsafeBytes { r in
                saved.withUnsafeBytes { s in
                    cmc_open(r.bindMemory(to: UInt8.self).baseAddress, r.count,
                             s.bindMemory(to: UInt8.self).baseAddress, s.count)
                }
            }
            guard ok else { throw CartridgeError.engine }
            if roxas { loadVoices() }
            else { voiceCount = 0 }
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
        cmc_clear_commands()
        previousKeys = 0
        notice = ""
        noticeFrames = 0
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
        if paused, let pad = Self.controller?.extendedGamepad {
            waitForRelease = Self.read(pad) != 0
        }
        paused = false
        lastTime = 0
        pending = 0
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .default)
            try session.setPreferredIOBufferDuration(0.01)
            try session.setActive(true)
            if let audio {
                refillAudio()
                try audio.start()
            }
        } catch { message = "Audio unavailable. Pause and resume to retry." }
        UIApplication.shared.isIdleTimerDisabled = true
        let timer = CADisplayLink(target: self, selector: #selector(render(_:)))
        timer.preferredFramesPerSecond = 60
        timer.add(to: .main, forMode: .common)
        link = timer
    }

    private(set) var notice = ""
    private var noticeFrames = 0
    private var previousKeys: UInt16 = 0

    private func step(_ pad: UInt16) {
        let keys = input.frame(controller: pad)
        let before = cmc_battle()
        cmc_run(keys)
        let after = cmc_battle()
        if noticeFrames > 0 { noticeFrames -= 1 }
        if after.cure == CureField || noticeFrames == 0 { notice = "" }
        if before.cure != CureField && after.cure != CureField {
            if after.cure == CureUsed && before.cure != CureUsed {
                notice = "CURE  +\(after.hp > before.hp ? after.hp - before.hp : 0) HP"
                noticeFrames = 45
            } else if after.drive > 0 && before.drive == 0 {
                notice = "DRIVE  ·  " + after.driveTime
                noticeFrames = 45
            } else if after.spell != 0 && before.spell != after.spell {
                let direction: UInt16 = after.spell == 8 ? 16 : after.spell == 7 ? 32 : 0
                notice = Input.spell(direction, tier: after.tier).uppercased()
                noticeFrames = 34
            } else if keys & 3072 == 3072 && previousKeys & 3072 != 3072 {
                let cure = keys & 32 != 0
                let command = cure ? "CURE  ·  " : "DRIVE  ·  "
                if after.commandPending && after.points >= 8 {
                    notice = command + "Queued"
                } else if after.points < 8 && after.drive == 0 && (!cure || after.cure == CureCharging) {
                    notice = command + "Need \(8 - after.points) Style"
                } else {
                    notice = command + (cure ? after.cureHint : after.driveHint)
                }
                noticeFrames = 40
            } else if keys & Input.magic == Input.magic && previousKeys & Input.magic != Input.magic {
                if before.weave && after.magicPending { notice = "CAST ON HIT" }
                else if after.magicPending { notice = Input.spell(keys, tier: after.tier) + " queued" }
                else { notice = before.cooldown > 0 ? "Magic recharging" : "Cannot cast yet" }
                noticeFrames = 18
            } else if before.magicPending && !after.magicPending {
                notice = ""
            }
        }
        previousKeys = keys
        if titleSprite != nil && titleFade != 0 { titleStep = (titleStep + 1) % TitleFloat.period }
        checkpoint += 1
    }

    // Let the output clock set the pace. Four frames cover display jitter
    // without introducing input lag in the picture.
    private func refillAudio() {
        let pad = gamepad()
        for _ in 0..<5 {
            if cmc_queued() >= 2048 { break }
            step(pad)
        }
    }

    @objc private func render(_ timer: CADisplayLink) {
        if audio?.isRunning == true {
            refillAudio()
        } else {
            let interval = 4389.0 / 262144.0
            pending += lastTime == 0 ? interval : min(3 * interval, timer.timestamp - lastTime)
            lastTime = timer.timestamp
            guard pending >= interval else { return }
            let pad = gamepad()
            while pending >= interval {
                pending -= interval
                step(pad)
            }
        }
        if checkpoint >= 60 { checkpoint = 0; flush() }
        titleFade = backdrop == nil ? 0 : cmc_title()
        if roxas && portraits.count == 3 { portrait = cmc_portrait() }
        if titleFade == 0 { titleStep = 0 }
        guard let p = cmc_pixels(),
              let provider = CGDataProvider(data: Data(bytes: p, count: 240*160*4) as CFData) else { return }
        frame = CGImage(width: 240, height: 160, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: 960,
                        space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue),
                        provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent)
    }
}
