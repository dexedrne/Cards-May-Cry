// libretro joypad bits. Keep press edges until the next emulated frame.
struct Input {
    static let magic: UInt16 = 2048 | 1
    static func spell(_ keys: UInt16, tier: UInt32 = 0) -> String {
        let level = min(2, Int(tier))
        if keys & 16 != 0 { return ["Thunder", "Thundara", "Thundaga"][level] }
        if keys & 32 != 0 { return ["Blizzard", "Blizzara", "Blizzaga"][level] }
        return ["Fire", "Fira", "Firaga"][level]
    }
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
        else if keys & Self.magic == Self.magic && held & Self.magic != Self.magic {
            moveDirection = keys & 48
        }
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

    // Stick shortcuts choose their own vertical direction, even while strafing.
    static func combat(_ keys: UInt16, battle: Bool, cure: Bool, drive: Bool, rightY: Float) -> UInt16 {
        guard battle, keys & 12 == 0 else { return keys }
        let moving = keys & ~(3072 | 48)
        if cure && drive { return keys }
        if cure { return moving | 3104 }
        if drive { return moving | 3072 }
        guard keys & 3072 == 0 else { return keys }
        if rightY >= 0.75 { return moving | rise }
        if rightY <= -0.75 { return moving | dive }
        return keys
    }

    static func controllerLabel(_ keys: UInt16) -> String {
        var actions: [String] = []
        if keys & 8 != 0 { actions.append("Start") }
        if keys & 4 != 0 { actions.append("Select") }
        if keys & 3072 == 3072 {
            actions.append(keys & 32 != 0 ? "Cure" : "Drive")
        } else if keys & magic == magic {
            return spell(keys)
        } else if keys & 2048 != 0 {
            actions.append(keys & 16 != 0 ? "Launch" : keys & 32 != 0 ? "Slam" : "Heavy")
        } else {
            if keys & 16 != 0 { actions.append("↑") }
            if keys & 32 != 0 { actions.append("↓") }
            if keys & 1024 != 0 { actions.append("Roll / Dash") }
        }
        if keys & 64 != 0 { actions.append("←") }
        if keys & 128 != 0 { actions.append("→") }
        if keys & 256 != 0 { actions.append("Attack") }
        if keys & 1 != 0 { actions.append("Jump") }
        return actions.isEmpty ? "Press a button or move the stick" : actions.joined(separator: "  ")
    }

    static func direction(_ x: Float, _ y: Float) -> UInt16 {
        var keys: UInt16 = 0
        if abs(x) >= 0.4 { keys |= x < 0 ? 64 : 128 }
        if abs(y) >= 0.4 { keys |= y < 0 ? 32 : 16 }
        return keys
    }
}
