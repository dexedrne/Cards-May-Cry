import ImageIO

// A missing or mis-sized sheet silently switches the HUD to the GBA portrait.
let sheetURL = URL(fileURLWithPath: "../art/RoxasHP.png")
let sheet = CGImageSourceCreateWithURL(sheetURL as CFURL, nil)!
let faces = CGImageSourceCreateImageAtIndex(sheet, 0, nil)!
precondition(faces.width == 3 * 64 && faces.height == 64)
precondition(faces.alphaInfo != .none && faces.alphaInfo != .noneSkipLast && faces.alphaInfo != .noneSkipFirst)

var rom = Data([1, 2, 3])
let patch = Data("BPS1".utf8) + Data([131,131,128,128,129,42,128]) + Data(repeating: 0, count: 12)
try Cartridge.apply(patch, to: &rom)
precondition(rom == Data([1,42,3]))
for n in 0..<patch.count {
    do { try Cartridge.apply(patch.prefix(n), to: &rom); fatalError("accepted truncated input") }
    catch CartridgeError.patch {}
}
var moved = Data([1, 2, 3])
let copyPatch = Data("BPS1".utf8) + Data([131,131,128,130,132,134,135]) + Data(repeating: 0, count: 12)
try Cartridge.apply(copyPatch, to: &moved)
precondition(moved == Data([3, 1, 2]))
var image = Data(count: Cartridge.size)
// The reserved ROM tail contains 0xff. BPS skips bytes that already match.
image.replaceSubrange(0x1ff0000..<Cartridge.size, with: Data(repeating: 0xff, count: 65536))
let blank = image
try Cartridge.apply(Data(contentsOf: URL(fileURLWithPath: "Action.bps")), to: &image)
precondition(image[0x19350] == 0 && image[0x19351] == 0x4b)

// No unintended shoulder chords in menus or when both sticks are clicked.
for active in [false,true] {
    let left: UInt16 = 64 | 16
    let right: UInt16 = 128 | 32
    precondition(Input.combat(left, battle: active, cure: true, drive: false, rightY: 1) == (active ? 3168 : left))
    precondition(Input.combat(right, battle: active, cure: false, drive: true, rightY: -1) == (active ? 3200 : right))
    precondition(Input.combat(left, battle: active, cure: true, drive: true, rightY: 0) == left)
    precondition(Input.combat(8, battle: active, cure: true, drive: false, rightY: 1) == 8)
    precondition(Input.combat(1024, battle: active, cure: false, drive: false, rightY: 1) == 1024)
    precondition(Input.combat(right, battle: active, cure: false, drive: false, rightY: 0.75) == (active ? 2192 : right))
    precondition(Input.combat(left, battle: active, cure: false, drive: false, rightY: -1) == (active ? 2144 : left))
    precondition(Input.combat(right, battle: active, cure: false, drive: false, rightY: 0.7) == right)
}

precondition(Input.controllerLabel(Input.magic) == "Fire")
precondition(Input.controllerLabel(Input.magic | 16) == "Thunder")
precondition(Input.controllerLabel(Input.magic | 32) == "Blizzard")
precondition(Input.spell(0, tier: 1) == "Fira")
precondition(Input.spell(16, tier: 1) == "Thundara")
precondition(Input.spell(32, tier: 1) == "Blizzara")
precondition(Input.spell(0, tier: 2) == "Firaga")
precondition(Input.spell(16, tier: 2) == "Thundaga")
precondition(Input.spell(32, tier: 2) == "Blizzaga")
var keys = Input()
keys.touch(Input.magic | 32)
keys.touch(16)
precondition(keys.frame(controller: 0) == Input.magic | 32)
precondition(keys.frame(controller: 0) == 16)
keys.touch(0)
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
for version in ["Preview04","Preview05","Preview06","Preview07","Preview08","Preview09","Preview10","Preview11","Preview12","Preview13","Build38"] {
    var upgrade = blank
    try Cartridge.apply(Data(contentsOf: URL(fileURLWithPath: "../action/fixtures/" + version + ".bps")), to: &upgrade)
    try Cartridge.apply(Data(contentsOf: URL(fileURLWithPath: "Upgrade" + version.replacingOccurrences(of: "Preview", with: "") + ".bps")), to: &upgrade)
    precondition(image == upgrade)
}
keys = Input()
keys.touch(3104)
keys.touch(0)
precondition(keys.frame(controller: 0) == 3104 && keys.frame(controller: 0) == 0)

let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: false)
defer { try? FileManager.default.removeItem(at: folder) }
let bundle = folder.appendingPathComponent("bundle")
try FileManager.default.createDirectory(at: bundle, withIntermediateDirectories: false)
let localClip = folder.appendingPathComponent("RoxasHit1.pcm")
let roots = [folder, bundle]
let original = Data([1, 2])
try original.write(to: bundle.appendingPathComponent("RoxasHit1.pcm"))
precondition(Cartridge.voice(1, roots: roots) == original && Cartridge.voice(2, roots: roots) == nil)
for bytes in [0, 3, 65538] {
    try Data(repeating: 1, count: bytes).write(to: localClip)
    precondition(Cartridge.voice(1, roots: roots) == original)
}
let replacement = Data(repeating: 3, count: 65536)
try replacement.write(to: localClip)
precondition(Cartridge.voice(1, roots: roots) == replacement)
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

precondition(Input.combine([32|64, Input.rise]).keys == 64|Input.rise)
precondition(Input.combine([16|128, Input.dive]).keys == 128|Input.dive)
precondition(Input.combine([32,3072]).keys == 3072)
precondition(Input.combine([16,3104]).keys == 3104)
precondition(Input.combine([64,256,1]).keys == 321)
for (w,h) in [(951,669),(890,626),(626,890),(669,951),(466,678),(375,667),(812,354),(320,500)] {
    let size = CGSize(width:CGFloat(w),height:CGFloat(h))
    let box = CGRect(origin:.zero,size:size)
    for manual in [false,true] {
        let p = PlayLayout(size:size,division:nil,flex:manual)
        precondition(box.contains(p.screen) && box.contains(p.toolbar) && box.contains(p.controls))
        precondition(abs(p.screen.width/p.screen.height-1.5)<0.001)
        precondition(p.sidePads == (w>h))
        precondition(p.split == (manual && h>w && h>=480))
        precondition(PlayLayout.canFlex(size, division:nil) == (h>w && h>=480))
        if !p.sidePads { precondition(p.screen.maxY <= p.controls.minY) }
    }
}
for band in [CGRect(x:0,y:287,width:890,height:42),CGRect(x:410,y:0,width:36,height:626)] {
    let size = CGSize(width:890,height:626)
    for flex in [true, false] {
        let p = PlayLayout(size:size,division:band,flex:flex)
        precondition(!p.split && p.sidePads && !PlayLayout.canFlex(size, division:band))
    }
}
for move in [Input.rise, Input.dive, 3072, 3104] {
    let steer: UInt16 = (move & 32 == 0 ? 32 : 16) | 64
    var pad = Input()
    pad.touch(steer)
    precondition(pad.frame(controller: 0) == steer)
    let tap = Input.combine([steer, move])
    pad.touch(tap.keys, move: tap.move)
    pad.touch(steer)
    precondition(pad.frame(controller: 0) == move | 64)
    precondition(pad.frame(controller: 0) == steer)
}

for (x, y, mask) in [(0,0,0),(0,-1,16),(1,-1,144),(1,0,128),(2,2,160),
                     (0,1,32),(-1,1,96),(-4,1,64),(-1,-1,80)] {
    let stick = Stick(x: CGFloat(x), y: CGFloat(y))
    precondition(stick.keys == UInt16(mask))
    precondition(hypot(stick.offset.x, stick.offset.y) <= 1.00001)
}
precondition(Stick(x: 0.12, y: 0.08).keys == 0)
precondition(Stick(x: 0.18, y: 0).keys == 128)
let stretch = Stick(x: 2, y: 0)
let anchor = 2 - stretch.offset.x * Stick.travel
precondition(Stick(x: 1.17 - anchor, y: 0, previous: stretch.keys).keys == 64)
precondition(Steering.arrow(x: 0, y: 0.26, previous: 0) == 32)

var costumed = image
try Cartridge.apply(Data(contentsOf: URL(fileURLWithPath: "Roxas.bps")), to: &costumed)
precondition(costumed.count == image.count && costumed != image)
precondition(costumed[0x19350...0x19353] == image[0x19350...0x19353])

for moving in [true,false] {
    precondition(Steering.auto.arrows(moving: moving) == !moving)
    precondition(Steering.dpad.arrows(moving: moving))
    precondition(!Steering.stick.arrows(moving: moving))
}
for x in -15...15 {
    for y in -15...15 {
        for old: UInt16 in [0,16,32,64,128] {
            let arrow = Steering.arrow(x: CGFloat(x)/10, y: CGFloat(y)/10, previous: old)
            precondition(arrow.nonzeroBitCount <= 1)
        }
    }
}
precondition(Steering.arrow(x: 0.92, y: 1, previous: 128) == 128)
precondition(Steering.arrow(x: 0.5, y: 1, previous: 128) == 32)
precondition(Steering.arrow(x: 0, y: 0.1, previous: 16) == 0)
precondition(Stick(x: 1, y: -0.4, previous: 144).keys == 144)
precondition(Stick(x: 1, y: -0.4, previous: 128).keys == 128)
precondition(Stick(x: 0.18, y: 0, previous: 128).keys == 128)
precondition(Stick(x: 0.12, y: 0, previous: 128).keys == 0)

var slide = Input()
slide.touch(64)
slide.touch(16)
precondition(slide.frame(controller: 0) == 16)
slide.touch(0)
precondition(slide.frame(controller: 0) == 0)

// A BPS skips pixels that already match in the real cartridge.
for region in [0x17cf758..<0x17d3658,0x183e398..<0x183f398,0x176ed5a..<0x176f0da] {
    precondition(costumed[region] != image[region])
}
precondition(costumed[0x183f398..<0x183fb98] == image[0x183f398..<0x183fb98])

var titled = costumed
Cartridge.titleBackdrop(&titled)
precondition(titled.count == costumed.count)
for map in [0x183e398, 0x183eb98] {
    for y in 0..<20 {
        let row = map + y*64
        precondition(titled[row..<row+30] == costumed[row..<row+30])
        precondition(titled[row+32] == 1 && titled[row+34] == 2 && titled[row+59] == 0)
        precondition(titled[row+60..<row+64] == costumed[row+60..<row+64])
    }
}
precondition(titled[0x184a41c] == 0xe0 && titled[0x184a41d] == 0x7f)

for size in [CGSize(width: 951, height: 669), CGSize(width: 844, height: 390),
             CGSize(width: 390, height: 844)] {
    for flex in [false, true] {
        let layout = PlayLayout(size: size, division: nil, flex: flex)
        precondition(layout.bezel.contains(layout.screen))
        if layout.sidePads {
            let rail = 3.25 * PlayLayout.unit(layout.controls.size, side: true)
            precondition(layout.toolbar.minX >= rail && layout.toolbar.maxX <= size.width - rail)
            precondition(layout.screen.width == min(size.width-12, (size.height-12) * 1.5) * 0.75)
        } else if layout.split {
            precondition(!layout.bezel.intersects(layout.toolbar))
        }
    }
}

let portrait = CGSize(width: 669, height: 951)
let wide = CGSize(width: 951, height: 669)
for size in [portrait, wide, CGSize(width: 390, height: 844), CGSize(width: 844, height: 390)] {
    let landscape = size.width > size.height
    let hinge = CGRect(x: 0, y: size.height/2 - 28, width: size.width, height: 40)
    for flipPortrait in [false,true] {
        for flipLandscape in [false,true] {
            let system = ConsoleTurn(size: size, portrait: flipPortrait, landscape: flipLandscape, followDevice: true)
            precondition(system == .none && system.local(hinge, in: size) == hinge)
            let turn = ConsoleTurn(size: size, portrait: flipPortrait, landscape: flipLandscape, followDevice: false)
            precondition(turn.rawValue == ((landscape ? flipLandscape : flipPortrait) ? 180 : 0))
            let band = turn.local(hinge, in: size)
            precondition(turn.local(band,in:size) == hinge)
            let layout = PlayLayout(size:size,division:band,flex:true)
            precondition(layout.sidePads == landscape && layout.split != landscape)
            if !landscape {
                for area in [layout.screen,layout.controls,layout.toolbar] {
                    precondition(!area.intersects(band))
                }
            }
        }
    }
}
let top = CGRect(x: 0, y: 0, width: 669, height: 380)
precondition(ConsoleTurn.half.local(top, in: portrait).maxY == portrait.height)

for (mask, name) in [(256,"Attack"), (1,"Jump"), (1024,"Roll / Dash"), (2048,"Heavy"),
                     (2064,"Launch"), (2080,"Slam"), (3072,"Drive"), (3104,"Cure"),
                     (8,"Start"), (4,"Select"), (144,"↑  →")] {
    precondition(Input.controllerLabel(UInt16(mask)) == name)
}
for size in [wide, portrait, CGSize(width:812, height:354)] {
    for flex in [true,false] {
        let touch = PlayLayout(size:size, division:nil, flex:flex)
        let pad = PlayLayout(size:size, division:nil, flex:flex, gamepad:true)
        precondition(!touch.expanded && pad.expanded == (size.width > size.height))
        precondition(pad.screen.width >= touch.screen.width)
        precondition(abs(pad.screen.width/pad.screen.height-1.5) < 0.001)
        if pad.expanded {
            precondition(pad.toolbar.isEmpty && pad.bezel == touch.bezel)
            precondition(pad.bezel == pad.screen.insetBy(dx: -6, dy: -6))
            precondition(abs(pad.screen.midY-size.height/2) < 0.001)
        }
        if size == portrait { precondition(pad.screen == touch.screen && pad.controls == touch.controls) }
        if size == wide { precondition(abs(pad.screen.width - 939*0.75) < 0.001 && pad.toolbar.maxY <= wide.height) }
    }
}

let still = TitleFloat.sprite(height: 1600, step: 0)
precondition(still == CGRect(x: 138, y: 78, width: 900, height: 1280))
for step in 0...TitleFloat.period {
    let frame = TitleFloat.sprite(height: 1600, step: step)
    precondition(frame.size == still.size && frame.minX == still.minX)
    precondition(frame.minY >= 54 && frame.minY <= 102 && frame.maxY < 1600)
    if step > 0 {
        let previous = TitleFloat.sprite(height: 1600, step: step-1)
        precondition(abs(frame.minY - previous.minY) < 0.6)
    }
}
precondition(TitleFloat.sprite(height: 1600, step: 66).minY == 54)
precondition(TitleFloat.sprite(height: 1600, step: 198).minY == 102)

let glass = CGRect(x: 14, y: 0, width: 951, height: 626)
for (left, right) in [(61,0), (0,61), (17,38), (0,0), (44,44)] {
    let safe = CGRect(x: glass.minX + CGFloat(left), y: 0,
                      width: glass.width - CGFloat(left + right), height: glass.height)
    let width = PlayLayout.centeredWidth(safe: safe, canvas: glass)
    precondition(width == glass.width - 2 * CGFloat(max(left, right)))
    for controller in [true, false] {
        let layout = PlayLayout(size: glass.size, division: nil, flex: true, gamepad: controller, controlsWidth: width)
        for turn in ConsoleTurn.allCases {
            let view = turn.local(layout.screen, in: glass.size).offsetBy(dx: glass.minX, dy: 0)
            let pad = turn.local(layout.controls, in: glass.size).offsetBy(dx: glass.minX, dy: 0)
            precondition(abs(view.midX - glass.midX) < 0.001 && glass.contains(view))
            precondition(abs(view.width - 921*0.75) < 0.001 && abs(view.height - 614*0.75) < 0.001 && safe.contains(pad))
        }
    }
}
for step in 0...TitleFloat.period {
    let pose = TitleFloat.sprite(height: 1600, step: step, size: TitleFloat.tall)
    precondition(pose.midX == 520 && pose.minY >= 76 && pose.maxY <= 1524)
    precondition(pose.width * 1484 == pose.height * 1060)
}

for width in [60.0, 75.0, 80.0, 88.0, 92.0, 100.0] {
    let large = PlayLayout(size: wide, division: nil, flex: false, landscapeSize: width)
    let base = PlayLayout(size: wide, division: nil, flex: false)
    precondition(large.screen.midX == wide.width/2 && large.screen.midY == wide.height/2)
    precondition(abs(large.screen.width - (wide.width-12)*width/100) < 0.001)
    precondition(large.controls == base.controls && large.toolbar == base.toolbar)
    for size in [wide, CGSize(width: 844, height: 390)] {
        for controller in [true, false] {
            let p = PlayLayout(size: size, division: nil, flex: false, gamepad: controller, landscapeSize: width)
            precondition(CGRect(origin: .zero, size: size).contains(p.bezel))
            precondition(p.bezel == p.screen.insetBy(dx: -6, dy: -6))
        }
    }
    let tall = PlayLayout(size: portrait, division: nil, flex: false, landscapeSize: width)
    precondition(tall.screen == PlayLayout(size: portrait, division: nil, flex: false).screen)
}
for flex in [true, false] {
    let normal = PlayLayout(size: portrait, division: nil, flex: flex)
    let small = PlayLayout(size: portrait, division: nil, flex: flex, landscapeSize: 60)
    precondition(small.screen == normal.screen && small.controls == normal.controls && small.bezel == normal.bezel)
}
