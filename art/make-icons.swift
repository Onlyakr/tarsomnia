// Usage: swift art/make-icons.swift   (rebuilds the icons in apps/mac/Resources from art/concepts)
import AppKit
import ImageIO
import UniformTypeIdentifiers

func source(_ name: String) -> CGImage {
    let file = CGImageSourceCreateWithURL(URL(filePath: "art/concepts/vinyl-\(name).png") as CFURL, nil)!
    return CGImageSourceCreateImageAtIndex(file, 0, nil)!
}

/// Draws a square crop of the art. A tile gets the margin and rounded corners of a macOS icon.
func render(_ art: CGImage, crop: CGRect, pixels: Int, tile: Bool = false) -> CGImage {
    let canvas = CGContext(
        data: nil, width: pixels, height: pixels, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    canvas.interpolationQuality = .high
    var frame = CGRect(x: 0, y: 0, width: pixels, height: pixels)
    if tile {
        frame = frame.insetBy(dx: frame.width * 100 / 1024, dy: frame.width * 100 / 1024)
        let corner = frame.width * 0.225
        canvas.addPath(CGPath(roundedRect: frame, cornerWidth: corner, cornerHeight: corner, transform: nil))
        canvas.clip()
    }
    canvas.draw(art.cropping(to: crop)!, in: frame)
    return canvas.makeImage()!
}

func write(_ image: CGImage, to url: URL, as type: UTType) {
    let file = CGImageDestinationCreateWithURL(url as CFURL, type.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(file, image, [kCGImageDestinationLossyCompressionQuality: 0.9] as CFDictionary)
    guard CGImageDestinationFinalize(file) else { fatalError("Could not write \(url.path())") }
}

let resources = URL(filePath: "apps/mac/Resources")
let awake = source("awake")
let asleep = source("asleep")

let face = CGRect(x: 185, y: 95, width: 884, height: 884)
write(render(asleep, crop: face, pixels: 512, tile: true), to: resources.appending(path: "AsleepIcon.png"), as: .png)

let iconset = FileManager.default.temporaryDirectory.appending(path: "Tarsomnia-\(UUID().uuidString).iconset")
try FileManager.default.createDirectory(at: iconset, withIntermediateDirectories: true)
for points in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let name = "icon_\(points)x\(points)\(scale == 2 ? "@2x" : "").png"
        write(render(awake, crop: face, pixels: points * scale, tile: true), to: iconset.appending(path: name), as: .png)
    }
}
let iconutil = try Process.run(
    URL(filePath: "/usr/bin/iconutil"), arguments: ["-c", "icns", iconset.path(), "-o", "apps/mac/Resources/AppIcon.icns"])
iconutil.waitUntilExit()
exit(iconutil.terminationStatus)
