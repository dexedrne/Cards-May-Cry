import SwiftUI

extension CMCBattle {
    var canReverse: Bool { roll == RollStarting || roll == RollOpen }
    var driveReady: Bool { hp > 0 && points >= 8 && drive == 0 }
    var rank: String { ["D", "C", "B", "A", "S", "SS", "SSS"][min(6, Int(points)/4)] }
    var driveTime: String { String(format: "%.1fs", ceil(Double(drive) / 6) / 10) }
    var driveDuration: String {
        String(format: "%.1fs", Double(120 + 10 * max(8, points) + bonusFrames) / 60)
    }
    var cureAmount: UInt32 { min(maxHP - hp, (maxHP+3)/4) }
    var charge: String { "\(points) / 8" }
    var cureHint: String {
        switch cure {
        case CureReady: return "+\(cureAmount) HP"
        case CureUsed: return "Healed"
        case CureDrive: return "In Drive"
        case CureFull: return "Full HP"
        case CureCharging: return charge
        case CureWait: return "Wait"
        default: return "In battle"
        }
    }
    var driveHint: String {
        if cure == CureField { return "In battle" }
        if drive > 0 { return driveTime }
        return driveReady ? driveDuration : charge
    }
}

struct Pad: UIViewRepresentable {
    let game: Game
    let wide: Bool
    let arrows: Bool
    let battle: CMCBattle
    func makeUIView(context: Context) -> PadView {
        let view = PadView()
        view.wide = wide
        view.isMultipleTouchEnabled = true
        view.backgroundColor = .clear
        view.isOpaque = false
        view.layer.shadowColor = UIColor.black.cgColor
        view.layer.shadowRadius = 2
        view.layer.shadowOffset = CGSize(width: 0, height: 3)
        view.layer.shadowOpacity = 0.65
        view.send = { game.input.touch($0, move: $1) }
        return view
    }
    func updateUIView(_ view: PadView, context: Context) {
        view.update(battle, newGame: cmc_new_game())
        if view.wide != wide { view.wide = wide; view.setNeedsLayout() }
        if view.arrows != arrows { view.arrows = arrows }
    }
    static func dismantleUIView(_ view: PadView, coordinator: ()) { view.send(0, nil) }
}

final class PadView: UIView {
    var wide = false
    private var battle = CMCBattle()
    private var newGame = false

    func update(_ status: CMCBattle, newGame: Bool) {
        guard battle.followup != status.followup || battle.roll != status.roll || battle.cure != status.cure || battle.points != status.points ||
              battle.weave != status.weave || battle.tier != status.tier || battle.cooldown != status.cooldown || battle.airborne != status.airborne || battle.hp != status.hp || battle.maxHP != status.maxHP ||
              (battle.drive+5)/6 != (status.drive+5)/6 || self.newGame != newGame else { return }
        if battle.cure != CureField && status.cure != CureField {
            if battle.roll != RollHit && status.roll == RollHit {
                impact.impactOccurred(intensity: 1)
            } else if (battle.cure != CureUsed && status.cure == CureUsed) || (battle.drive == 0 && status.drive > 0) {
                impact.impactOccurred(intensity: 0.92)
            } else if !battle.driveReady && status.driveReady {
                impact.impactOccurred(intensity: 0.48)
            }
        }
        battle = status
        self.newGame = newGame
        setNeedsDisplay()
    }

    private var floating = false
    var send: (UInt16, UInt16?) -> Void = { _, _ in }
    var arrows = false {
        didSet {
            // Don't carry a held direction into a new menu or out of one.
            if let steering { touches.removeValue(forKey: steering) }
            steering = nil
            offset = .zero
            direction = 0
            refresh()
        }
    }
    private var direction: UInt16 = 0
    private var touches = [UITouch: UInt16]()
    private var buttons: [(String, UInt16, CGRect)] = []
    private var steering: UITouch?
    private var offset = CGPoint.zero
    private var origin = CGPoint.zero
    private let impact = UIImpactFeedbackGenerator(style: .rigid)
    private var centerPad = CGPoint.zero
    private var unit: CGFloat = 0
    private var previousSize = CGSize.zero
    private var previousWide = false

    override func layoutSubviews() {
        super.layoutSubviews()
        guard bounds.size != previousSize || wide != previousWide else { return }
        previousSize = bounds.size
        previousWide = wide
        steering = nil
        direction = 0
        offset = .zero
        touches.removeAll()
        buttons.removeAll()
        refresh()
        let w = bounds.width, h = bounds.height
        unit = PlayLayout.unit(bounds.size, side: wide)
        let d = unit, side = 1.62*d, y = h - (wide ? 3.26 : 2.52)*d
        centerPad = CGPoint(x: side, y: y)
        func add(_ label: String, _ key: UInt16, _ x: CGFloat, _ y: CGFloat, _ width: CGFloat = 1, _ height: CGFloat = 1) {
            buttons.append((label,key,CGRect(x:x-width*d/2,y:y-height*d/2,width:width*d,height:height*d)))
        }
        add("A",256,w-side+0.75*d,y,1.46,1.46)
        add("B",1,w-side-0.75*d,y,1.46,1.46)
        add("L",1024,side,y-2.60*d,2.96,0.96)
        add("R",2048,w-side-0.75*d,y-1.46*d,1.46,0.96)
        add("MAGIC",Input.magic,w-side+0.75*d,y-1.46*d,1.46,0.96)
        add("CURE",3104,w-side-0.75*d,y+1.46*d,1.46,0.96)
        add("DRIVE",3072,w-side+0.75*d,y+1.46*d,1.46,0.96)
        add("SELECT",4,wide ? side : side-0.72*d,h-0.52*d,wide ? 2.4 : 1.45,0.92)
        add("START",8,wide ? w-side : side+0.8*d,h-0.52*d,wide ? 2.4 : 1.45,0.92)
        setNeedsDisplay()
    }

    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        !wide || point.x < unit*3.25 || point.x > bounds.width-unit*3.25
    }
    private func refresh() {
        let state = Input.combine(touches.values)
        send(state.keys, state.move)
        setNeedsDisplay()
    }
    override func touchesBegan(_ set: Set<UITouch>, with event: UIEvent?) { touchesMoved(set, with: event) }
    override func touchesMoved(_ set: Set<UITouch>, with event: UIEvent?) {
        var strike: CGFloat = 0
        for t in set {
            guard t.phase == .began || touches[t] != nil else { continue }
            let point = t.location(in: self)
            let dx = point.x - centerPad.x, dy = point.y - centerPad.y
            if steering == nil && t.phase == .began && unit > 0 && hypot(dx, dy) <= 1.52*unit {
                steering = t
                // A rim tap points immediately. A drag from the grip starts under the thumb.
                floating = !arrows && hypot(dx, dy) <= 0.57*unit
                origin = floating ? point : centerPad
                strike = max(strike, 0.3)
            }
            if t === steering {
                guard unit > 0 else { continue }
                if arrows {
                    let key = Steering.arrow(x: dx/unit, y: dy/unit, previous: direction)
                    if key != 0 && key != direction { strike = max(strike, 0.55) }
                    direction = key
                } else {
                    let stick = Stick(x: (point.x-origin.x)/unit, y: (point.y-origin.y)/unit, previous: direction)
                    // Follow an overextended thumb so reversing never requires dragging back across the screen.
                    if floating {
                        let travel = Stick.travel * unit
                        origin = CGPoint(x: point.x-stick.offset.x*travel, y: point.y-stick.offset.y*travel)
                    }
                    if direction == 0 && stick.keys != 0 { strike = max(strike, 0.42) }
                    offset = stick.offset
                    direction = stick.keys
                }
                touches[t] = direction
                continue
            }
            let next = buttons.first { $0.2.contains(point) && ($0.1 != Input.magic || battle.cure != CureField) }?.1 ?? 0
            if next != 0 && touches[t] != next {
                strike = max(strike, next == 256 || next & 2048 != 0 ? 0.9 : 0.6)
            }
            touches[t] = next
        }
        if strike > 0 {
            impact.impactOccurred(intensity: strike)
            impact.prepare()
        }
        refresh()
    }
    override func touchesEnded(_ set: Set<UITouch>, with event: UIEvent?) {
        for t in set {
            if t === steering { steering = nil; direction = 0; offset = .zero }
            touches.removeValue(forKey: t)
        }
        refresh()
    }
    override func touchesCancelled(_ set: Set<UITouch>, with event: UIEvent?) { touchesEnded(set, with: event) }

    private let cream = UIColor(red: 1, green: 0.95, blue: 0.81, alpha: 1)
    private let honey = UIColor(red: 1, green: 0.73, blue: 0.17, alpha: 1)
    private let red = UIColor(red: 0.82, green: 0.16, blue: 0.16, alpha: 1)
    private let ink = UIColor(red: 0.06, green: 0.06, blue: 0.10, alpha: 1)
    private let slate = UIColor(red: 0.20, green: 0.22, blue: 0.32, alpha: 1)

    private func cap(_ box: CGRect, round: Bool, color: UIColor, edge: UIColor, down: Bool) {
        let radius = round ? box.width/2 : min(box.height*0.27, 13)
        let depth: CGFloat = down ? 1 : 3
        let path = UIBezierPath(roundedRect: box, cornerRadius: radius)
        edge.setFill()
        UIBezierPath(roundedRect: box.offsetBy(dx: 0, dy: depth), cornerRadius: radius).fill()
        color.setFill()
        path.fill()
        edge.withAlphaComponent(0.75).setStroke()
        path.lineWidth = 1.4
        path.stroke()
    }

    private func movement(_ c: CGContext) {
        c.saveGState()
        c.translateBy(x: centerPad.x, y: centerPad.y)
        c.scaleBy(x: unit, y: unit)
        let track = CGRect(x: -1.46, y: -1.46, width: 2.92, height: 2.92)
        c.setFillColor(ink.cgColor)
        c.fillEllipse(in: track)
        c.setStrokeColor((steering == nil ? slate : honey).cgColor)
        c.setLineWidth(0.065)
        c.strokeEllipse(in: track)
        if direction != 0 {
            let x: CGFloat = direction & 64 != 0 ? -1 : direction & 128 != 0 ? 1 : 0
            let y: CGFloat = direction & 16 != 0 ? -1 : direction & 32 != 0 ? 1 : 0
            let angle = atan2(y, x)
            c.setLineCap(.round)
            c.setLineWidth(0.11)
            c.setStrokeColor(cream.cgColor)
            c.addArc(center: .zero, radius: 1.46, startAngle: angle-0.37, endAngle: angle+0.37, clockwise: false)
            c.strokePath()
            if arrows { c.translateBy(x: x*0.055, y: y*0.055) }
        }
        if arrows {
            c.setFillColor(slate.cgColor)
            let vertical = CGRect(x: -0.46, y: -1.38, width: 0.92, height: 2.76)
            let horizontal = CGRect(x: -1.38, y: -0.46, width: 2.76, height: 0.92)
            UIBezierPath(roundedRect: vertical, cornerRadius: 0.16).fill()
            UIBezierPath(roundedRect: horizontal, cornerRadius: 0.16).fill()
        }
        for key: UInt16 in [16,128,32,64] {
            let lit = direction & key != 0
            if arrows && lit {
                honey.setFill()
                UIBezierPath(roundedRect: CGRect(x: -0.46, y: -1.38, width: 0.92, height: 0.92),
                             cornerRadius: 0.16).fill()
            }
            let y: CGFloat = arrows ? -1.09 : -1.29
            let d: CGFloat = arrows ? 0.22 : 0.11
            c.move(to: CGPoint(x: -d, y: y+d))
            c.addLine(to: CGPoint(x: 0, y: y))
            c.addLine(to: CGPoint(x: d, y: y+d))
            c.setLineJoin(.round)
            c.setLineCap(.round)
            c.setLineWidth(arrows ? 0.095 : 0.055)
            c.setStrokeColor((lit ? (arrows ? ink : honey) : cream).cgColor)
            c.strokePath()
            c.rotate(by: .pi/2)
        }
        if !arrows {
            c.translateBy(x: offset.x*0.84, y: offset.y*0.84)
            let grip = CGRect(x: -0.57, y: -0.57, width: 1.14, height: 1.14)
            c.setFillColor((steering == nil ? cream : honey).cgColor)
            c.fillEllipse(in: grip)
            c.setStrokeColor(red.cgColor)
            c.setLineWidth(0.075)
            c.strokeEllipse(in: grip)
        }
        c.setFillColor((arrows ? honey : ink).cgColor)
        c.addLines(between: [CGPoint(x: -0.22, y: 0.19), CGPoint(x: -0.32, y: -0.14),
                             CGPoint(x: -0.13, y: -0.03), CGPoint(x: 0, y: -0.24),
                             CGPoint(x: 0.13, y: -0.03), CGPoint(x: 0.32, y: -0.14),
                             CGPoint(x: 0.22, y: 0.19)])
        c.fillPath()
        c.restoreGState()
    }

    override func draw(_ rect: CGRect) {
        guard unit > 0, let c = UIGraphicsGetCurrentContext() else { return }
        movement(c)
        for (label, key, box) in buttons {
            if key == Input.magic && battle.cure == CureField { continue }
            let down = touches.values.contains(key)
            let face = key == 256 || key == 1
            let boxTop = box.insetBy(dx: 3, dy: 4).offsetBy(dx: 0, dy: down ? 1 : -1)
            let healing = key == 3104 && (battle.cure == CureReady || battle.cure == CureUsed)
            let charged = key == 3072 && (battle.driveReady || battle.drive > 0)
            let top: UIColor
            if down { top = honey }
            else if key == 1024 && battle.canReverse { top = UIColor(red: 0.11, green: 0.34, blue: 0.72, alpha: 1) }
            else if healing || (key == 1024 && battle.roll == RollHit) { top = UIColor(red: 0.03, green: 0.45, blue: 0.29, alpha: 1) }
            else if key == Input.magic && battle.weave { top = .systemPurple }
            else if key == Input.magic && battle.cooldown == 0 { top = battle.link ? .systemPurple : .systemIndigo }
            else if charged { top = UIColor(red: 0.63, green: 0.26, blue: 0.03, alpha: 1) }
            else { top = key == 256 ? red : slate }
            cap(boxTop, round: face, color: top, edge: down ? red : face ? cream : honey, down: down)

            let hint: String?
            switch key {
            case Input.magic:
                hint = battle.weave ? "On hit" : battle.cooldown > 0 ?
                    String(format: "%.1fs", ceil(Double(battle.cooldown)/6)/10) : Input.spell(direction, tier: battle.tier)
            case 3104: hint = battle.cureHint
            case 3072: hint = battle.driveHint
            case 256: hint = newGame ? "Hold to start" : "Attack"
            case 1: hint = "Jump"
            case 1024:
                if battle.followup == 6 { hint = "Counter set" }
                else if battle.followup == 5 || battle.canReverse { hint = "Tap to counter" }
                else if battle.roll == RollHit { hint = "Counter hit!" }
                else { hint = "Roll / Dash" }
            case 2048: hint = "Heavy"
            default: hint = nil
            }
            c.saveGState()
            c.translateBy(x: boxTop.midX, y: boxTop.midY)
            let color = down ? ink : cream
            let size = unit * (face ? 0.61 : label.count == 1 ? 0.36 : label.count > 5 ? 0.29 : 0.33)
            let font = UIFont(name: "AvenirNextCondensed-Heavy", size: size) ?? .boldSystemFont(ofSize: size)
            let small = UIFont.systemFont(ofSize: max(9, unit*0.20), weight: .bold)
            let show = hint != nil && boxTop.height > font.lineHeight + small.lineHeight
            func line(_ s: String, _ font: UIFont, _ y: CGFloat) {
                let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
                let text = s.size(withAttributes: attrs)
                c.saveGState()
                c.scaleBy(x: min(1, boxTop.width*0.79/text.width), y: 1)
                s.draw(at: CGPoint(x: -text.width/2, y: y-text.height/2), withAttributes: attrs)
                c.restoreGState()
            }
            var title = label
            if !show {
                if key == Input.magic, let hint { title = hint }
                if key == 3104 && battle.cure == CureUsed { title = "Healed" }
            }
            line(title, font, show ? -small.lineHeight/2 : 0)
            if let hint, show { line(hint, small, font.lineHeight*0.33) }
            c.restoreGState()
        }
    }
}
