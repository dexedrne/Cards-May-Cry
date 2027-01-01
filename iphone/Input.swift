// libretro joypad bits. Keep press edges until the next emulated frame.
struct Input {
    static let rise: UInt16 = 2048 | 16
    static let dive: UInt16 = 2048 | 32

    // Let a single combat button override the thumb still steering on the pad.
    static func combine(_ touches: some Sequence<UInt16>) -> (keys: UInt16, move: UInt16?) {
        var keys: UInt16 = 0, vertical: UInt16 = 0
        for key in touches {
            keys |= key
            if key == rise || key == dive || key == 3104 || key == 3072 { vertical |= key }
        }
        if vertical != 0 { keys = (keys & ~48) | (vertical & 48) }
        return (keys, vertical == 0 ? nil : vertical & 48)
    }

    private var held: UInt16 = 0
    private var presses: UInt16 = 0
    private var moveDirection: UInt16?
    mutating func touch(_ keys: UInt16, move: UInt16? = nil) {
        // A quick release can restore the steering thumb before the core polls.
        if let move { moveDirection = move }
        // A slide before the next frame should not combine two menu rows.
        if keys & 240 != 0 { presses &= ~(240 & ~keys) }
        presses |= keys & ~held
        held = keys
    }

    mutating func frame(controller: UInt16) -> UInt16 {
        var keys = held | presses | controller
        presses = 0
        if let moveDirection {
            keys = (keys & ~48) | moveDirection
            self.moveDirection = nil
        }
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
