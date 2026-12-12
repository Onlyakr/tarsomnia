import SwiftUI

struct Palette {
    let background, standRim, standTop, standBottom, track: Color

    static let awake = Palette(
        background: Color(hex: 0x5C49A0), standRim: Color(hex: 0x7C69C0), standTop: Color(hex: 0x533F98),
        standBottom: Color(hex: 0x422F82), track: Color(hex: 0x2B1D60))
    static let asleep = Palette(
        background: Color(hex: 0xFCADA5), standRim: Color(hex: 0xFFC4BC), standTop: Color(hex: 0xF59A92),
        standBottom: Color(hex: 0xE8847C), track: Color(hex: 0xC4625D))
}

/// Lays the awake look over the asleep one, the same way the pictures were mixed.
struct Fade<Content: View>: View {
    let wakefulness: Double
    @ViewBuilder let content: (Palette) -> Content

    var body: some View {
        ZStack {
            ZStack { content(.asleep) }
            ZStack { content(.awake) }.opacity(wakefulness)
        }
    }
}

extension Color {
    init(hex: UInt32) {
        self.init(
            red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }
}
