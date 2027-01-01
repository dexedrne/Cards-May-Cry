var rom = Data([1, 2, 3])
let patch = Data("BPS1".utf8) + Data([131,131,128,128,129,42,128]) + Data(repeating: 0, count: 12)
try Cartridge.apply(patch, to: &rom)
precondition(rom == Data([1,42,3]))
for n in 0..<patch.count {
    do { try Cartridge.apply(patch.prefix(n), to: &rom); fatalError("accepted truncated input") }
    catch CartridgeError.patch {}
}
var image = Data(count: Cartridge.size)
try Cartridge.apply(Data(contentsOf: URL(fileURLWithPath: "Action.bps")), to: &image)
precondition(image[0x19350] == 0 && image[0x19351] == 0x4b)
