import Foundation
import CryptoKit

enum CartridgeError: LocalizedError {
    case game, patch, save, engine
    var errorDescription: String? {
        switch self {
        case .game: return "Choose the unzipped, clean US Chain of Memories .gba (32 MiB, B8CE) or a standard Preview 04 through 14 game."
        case .patch: return "Patch verification failed. Reinstall the app from the release."
        case .save: return "Expected a 32 KiB CardsMayCry.srm. Back up your save in Files before replacing it."
        case .engine: return "Couldn’t start the GBA core. Your save is unchanged."
        }
    }
}

enum Cartridge {
    static let size = 32 * 1024 * 1024
    static let clean = "6f6e7b61bb7b6ef7e2bea6e9dd01e70570a715835cc3713abe86186fd2c4e28d"

    // Prefer Files over the bundle per slot. Read one extra byte to reject long clips.
    static func voice(_ index: Int, roots: [URL]) -> Data? {
        for root in roots {
            let url = root.appendingPathComponent("RoxasHit\(index).pcm")
            guard let file = try? FileHandle(forReadingFrom: url) else { continue }
            defer { try? file.close() }
            if let data = try? file.read(upToCount: 65537),
               !data.isEmpty && data.count <= 65536 && data.count.isMultiple(of: 2) {
                return data
            }
        }
        return nil
    }

    static func loadSave(_ slot: URL, starter: URL?) throws -> Data {
        let existing = FileManager.default.fileExists(atPath: slot.path)
        guard let url = existing ? slot : starter else { return Data() }
        let file = try FileHandle(forReadingFrom: url)
        defer { try? file.close() }
        let save = try file.read(upToCount: 32769) ?? Data()
        guard save.count == 32768 else { throw CartridgeError.save }
        if !existing { try save.write(to: slot, options: .withoutOverwriting) }
        return save
    }

    // Use a cyan tile for both title backgrounds. The logo and menu sprites
    // stay in the GBA layer. Only change the verified, in-memory Roxas copy.
    static func titleBackdrop(_ rom: inout Data) {
        let tile = 0x17c77b8 + 2*32
        rom.replaceSubrange(tile..<tile+32, with: repeatElement(UInt8(0x22), count: 32))
        rom[0x184a41c] = 0xe0
        rom[0x184a41d] = 0x7f
        for map in [0x183e398, 0x183eb98] {
            for y in 0..<20 {
                for x in 15..<30 {
                    let cell = map + (32*y+x)*2
                    rom[cell] = x < 17 ? 1 : 2
                    rom[cell+1] = 0
                }
            }
        }
    }

    static func digest(_ data: Data) -> String {
        SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
    }

    static func load(_ url: URL) throws -> (Data, Bool) {
        guard try url.resourceValues(forKeys: [.fileSizeKey]).fileSize == size else { throw CartridgeError.game }
        var rom = try Data(contentsOf: url)
        let id = digest(rom)
        let patchName: String
        switch id {
        case "cc26f113ce8a7a89f8ba843325fefffb712fde19a5d8712d65dfde1bcff371fb": patchName = "Upgrade04"
        case "810e12a2cd78e638b6d80c50115de48226107b6f810616c70df914634a8e6979": patchName = "Upgrade05"
        case "7a664cf345119196a8b1d3818d5bd0017de8b5fe403af9b6d706d4c2b17ecc4d": patchName = "Upgrade06"
        case "e02eb59fcbcf0977915699c1fa6d45e29b6c8f1f60a4594c415442c63a62ef0f": patchName = "Upgrade07"
        case "8126fd3f8d7cd17b8c3c6139a1927b7bafaf3d5c3189fdd9aa23fa41417d3968": patchName = "Upgrade08"
        case "34385582d140d3d16ea3f0d6ba7df5313fff01eefbb7ca3d39ff0343505d4395": patchName = "Upgrade09"
        case "d3b47c49207d936b81b45b85b85b91e0e1fecd74d2d5ee0a6eabb127d28bc89c": patchName = "Upgrade10"
        case "11779c575a7ed4e4d15b3f59efc872984f5c681ab509917bd981e62d86b684ed": patchName = "Upgrade12"
        case "497be76f0c3a6e18b7fc8eb3ac4dc407569509d5253c4dfec7f46b6a787bc2c9": patchName = "Upgrade11"
        case "86bb623d7e1d25da76f6a64fb65b04d1f958b3a1eaec7bca46a94cb6d1bc4cc8": patchName = "Upgrade13"
        case "d20b47ffe9c0c68e7f748a43523cf24f352aef636e90acdbb7cacddd58821471": patchName = "UpgradeBuild38"
        default: patchName = "Action"
        }
        let upgraded = patchName != "Action"
        guard let hash = Bundle.main.url(forResource: "target", withExtension: "sha256"),
              let bps = Bundle.main.url(forResource: patchName, withExtension: "bps") else { throw CartridgeError.patch }
        let expected = try String(contentsOf: hash, encoding: .utf8).trimmingCharacters(in: .whitespacesAndNewlines)
        if id == expected { return (rom, false) }
        guard id == clean || upgraded else { throw CartridgeError.game }
        try apply(Data(contentsOf: bps), to: &rom)
        guard digest(rom) == expected else { throw CartridgeError.patch }
        return (rom, upgraded)
    }

    // SourceCopy always reads the original cartridge, even after earlier writes.
    static func apply(_ patch: Data, to rom: inout Data) throws {
        let end = patch.count - 12
        guard end > 4, patch.starts(with: "BPS1".utf8) else { throw CartridgeError.patch }
        let source = rom
        var i = 4, pos = 0, relative = 0
        func number() throws -> Int {
            var result = 0
            for shift in stride(from: 0, through: 28, by: 7) {
                guard i < end else { throw CartridgeError.patch }
                let n = Int(patch[i])
                i += 1
                result += ((n & 127) + (shift == 0 ? 0 : 1)) << shift
                if n >= 128 { return result }
            }
            throw CartridgeError.patch
        }
        guard try number() == rom.count, try number() == rom.count, try number() == 0 else { throw CartridgeError.patch }
        while i < end {
            let op = try number(), length = (op >> 2) + 1
            guard pos + length <= rom.count, op & 3 <= 2 else { throw CartridgeError.patch }
            if op & 3 == 2 {
                let delta = try number()
                relative += delta & 1 == 0 ? delta >> 1 : -(delta >> 1)
                guard relative >= 0, relative + length <= source.count else { throw CartridgeError.patch }
                rom.replaceSubrange(pos..<(pos + length), with: source[relative..<(relative + length)])
                relative += length
            } else if op & 1 == 1 {
                guard i + length <= end else { throw CartridgeError.patch }
                rom.replaceSubrange(pos..<(pos + length), with: patch[i..<(i + length)])
                i += length
            }
            pos += length
        }
        guard pos == rom.count else { throw CartridgeError.patch }
    }
}
