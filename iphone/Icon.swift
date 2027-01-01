import AppKit

let context = CGContext(data: nil, width: 1024, height: 1024, bitsPerComponent: 8, bytesPerRow: 4096,
                        space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)
let shade = NSGradient(starting: NSColor(red: 0.06, green: 0.04, blue: 0.12, alpha: 1),
                       ending: NSColor(red: 0.54, green: 0.04, blue: 0.19, alpha: 1))!
shade.draw(in: NSRect(x: 0,y: 0,width: 1024,height: 1024), angle: 55)
let card = NSBezierPath(roundedRect: NSRect(x: 288,y: 188,width: 448,height: 648), xRadius: 46, yRadius: 46)
var tilt = AffineTransform()
tilt.translate(x: 512,y: 512)
tilt.rotate(byDegrees: -15)
tilt.translate(x: -512,y: -512)
card.transform(using: tilt)
NSColor.systemPink.setStroke()
card.lineWidth = 43
card.stroke()
let bolt = NSBezierPath()
bolt.move(to: NSPoint(x: 714,y: 932))
for (x,y) in [(235,441),(481,455),(309,91),(801,600),(555,576)] {
    bolt.line(to: NSPoint(x: CGFloat(x),y: CGFloat(y)))
}
bolt.close()
NSColor(red: 1, green: 0.84, blue: 0.61, alpha: 1).setFill()
bolt.fill()
let bitmap = NSBitmapImageRep(cgImage: context.makeImage()!)
try bitmap.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
