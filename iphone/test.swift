var rom = Data([1, 2, 3])
let patch = Data("BPS1".utf8) + Data([131,131,128,128,129,42,128]) + Data(repeating: 0, count: 12)
try Cartridge.apply(patch, to: &rom)
precondition(rom == Data([1,42,3]))
for n in 0..<patch.count {
    do { try Cartridge.apply(patch.prefix(n), to: &rom); fatalError("accepted truncated input") }
    catch CartridgeError.patch {}
}
var image = Data(count: Cartridge.size)
// The reserved ROM tail contains 0xff. BPS skips bytes that already match.
image.replaceSubrange(0x1ff0000..<Cartridge.size, with: Data(repeating: 0xff, count: 65536))
let blank = image
try Cartridge.apply(Data(contentsOf: URL(fileURLWithPath: "Action.bps")), to: &image)
precondition(image[0x19350] == 0 && image[0x19351] == 0x4b)

var keys = Input()
keys.touch(2048|32)
keys.touch(0)
precondition(keys.frame(controller: 0) == 2080)
precondition(keys.frame(controller: 0) == 0)
keys.touch(256)
precondition(keys.frame(controller: 64) == 320)
precondition(keys.frame(controller: 0) == 256)
keys.touch(16)
keys.touch(32)
precondition(keys.frame(controller: 0) == 32)
precondition(Input.direction(-0.8, 0.95) == 80)
precondition(Input.direction(0.3, -0.1) == 0)
for version in ["04","05","06"] {
    var upgrade = blank
    try Cartridge.apply(Data(contentsOf: URL(fileURLWithPath: "../action/fixtures/Preview" + version + ".bps")), to: &upgrade)
    try Cartridge.apply(Data(contentsOf: URL(fileURLWithPath: "Upgrade" + version + ".bps")), to: &upgrade)
    precondition(image == upgrade)
}
keys = Input()
keys.touch(3104)
keys.touch(0)
precondition(keys.frame(controller: 0) == 3104 && keys.frame(controller: 0) == 0)

let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: false)
defer { try? FileManager.default.removeItem(at: folder) }
let slot = folder.appendingPathComponent("save")
let seed = folder.appendingPathComponent("starter")
let empty = try Cartridge.loadSave(slot, starter: nil)
precondition(empty.isEmpty)
try Data([1]).write(to: seed)
do { _ = try Cartridge.loadSave(slot, starter: seed); fatalError("accepted truncated save") }
catch CartridgeError.save {}
let initial = Data(repeating: 7, count: 32768)
try initial.write(to: seed)
let loaded = try Cartridge.loadSave(slot, starter: seed)
precondition(loaded == initial)
try Data(repeating: 9, count: 32768).write(to: seed)
let progress = try Cartridge.loadSave(slot, starter: seed)
precondition(progress == initial)
