// libretro joypad bits. Keep press edges until the next emulated frame.
struct Input {
    private var held: UInt16 = 0
    private var presses: UInt16 = 0
    mutating func touch(_ keys: UInt16) {
        presses |= keys & ~held
        held = keys
    }

    mutating func frame(controller: UInt16) -> UInt16 {
        var keys = held | presses | controller
        presses = 0
        // Current directions take priority over a just-released opposite.
        for axis in [UInt16(48), UInt16(192)] where keys & axis == axis {
            keys &= ~axis
            let current = held & axis
            if current != axis { keys |= current }
        }
        return keys
    }

    static func direction(_ x: Float, _ y: Float) -> UInt16 {
        var keys: UInt16 = 0
        if abs(x) >= 0.4 { keys |= x < 0 ? 64 : 128 }
        if abs(y) >= 0.4 { keys |= y < 0 ? 32 : 16 }
        return keys
    }
}
