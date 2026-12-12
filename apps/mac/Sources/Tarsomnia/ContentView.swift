import SwiftUI

struct ContentView: View {
    @Bindable var model: AppModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// How far awake the animal is, from 0 to 1. The eyes, the colours and the knob all follow it.
    @State private var wakefulness = 0.0
    @State private var grab: Grab?
    @State private var shown = Shown()

    private static let asleepIcon = NSImage(named: "AsleepIcon")
    private static let label =
        Locale.preferredLanguages.first?.hasPrefix("th") == true ? "ไม่ให้ Mac หลับ" : "Keep Mac awake"

    private struct Grab {
        var start: Double
        var hasMoved = false
        var lastMove = Date.distantPast
    }

    var body: some View {
        Stage(wakefulness: wakefulness, isPressed: grab != nil, shown: shown)
            .animation(.easeOut(duration: 0.15), value: grab != nil)
            .overlay(alignment: .top) { handle.padding(.top, StandView.top + StandView.switchTop) }
            .ignoresSafeArea()
            // The title bar adds its own height on top of this, and the stand fills it.
            .frame(height: 412)
            .onChange(of: model.isOn, initial: true) {
                // Nil brings back the awake icon from the app bundle.
                NSApp.applicationIconImage = model.isOn ? nil : Self.asleepIcon
                settle()
            }
    }

    /// Takes the clicks and drags. The stage draws what they do.
    private var handle: some View {
        Capsule()
            .fill(.clear)
            .contentShape([.interaction, .focusEffect], Capsule())
            .frame(width: Knob.track.width, height: Knob.track.height)
            .gesture(slide)
            // Otherwise the first click on a window in the background would only bring it forward.
            .allowsWindowActivationEvents(true)
            .background {
                // The only control, so Space works without moving focus to it first.
                Button("") { model.isOn.toggle() }
                    .keyboardShortcut(.space, modifiers: [])
                    .opacity(0)
            }
            .accessibilityRepresentation { Toggle(Self.label, isOn: $model.isOn) }
    }

    private var slide: some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { drag in
                var held = grab ?? Grab(start: shown.wakefulness)
                held.lastMove = drag.time
                held.hasMoved = held.hasMoved || abs(drag.translation.width) > 3
                grab = held
                if held.hasMoved { wakefulness = min(max(held.start + drag.translation.width / Knob.travel, 0), 1) }
            }
            .onEnded { drag in
                if let grab, grab.hasMoved {
                    // A flick counts for where it would have carried the knob. One that stopped first does not.
                    let isFlick = drag.time.timeIntervalSince(grab.lastMove) < 0.08
                    let distance = isFlick ? drag.predictedEndTranslation.width : drag.translation.width
                    model.isOn = grab.start + distance / Knob.travel > 0.5
                } else {
                    model.isOn.toggle()
                }
                grab = nil
                settle()
            }
    }

    private func settle() {
        // The small bounce is cut off at either end, so the knob runs into its stop instead of creeping up to it.
        let spring = Animation.spring(duration: model.isOn ? 0.56 : 0.64, bounce: 0.15)
        withAnimation(reduceMotion ? .linear(duration: 0.15) : spring) {
            wakefulness = model.isOn ? 1 : 0
        }
    }
}

/// What is on screen right now, so a drag can pick the knob up in the middle of an animation.
final class Shown {
    var wakefulness = 0.0
}

/// Draws any moment between asleep and awake from one number, so nothing can fall out of step.
private struct Stage: View, Animatable {
    var wakefulness: Double
    let isPressed: Bool
    let shown: Shown

    var animatableData: Double {
        get { wakefulness }
        set { wakefulness = newValue }
    }

    var body: some View {
        let wake = min(max(wakefulness, 0), 1)
        let picture = Frames.image(at: wake)
        let _ = shown.wakefulness = wake
        ZStack(alignment: .top) {
            picture
                .resizable()
                .frame(width: 340, height: 340)
                // It stretches a little on the way between the two, with its hands still on the branch.
                .scaleEffect(y: 1 + 0.022 * sin(.pi * wake), anchor: UnitPoint(x: 0.5, y: 0.833))
            StandView(wakefulness: wake)
                .overlay(alignment: .top) {
                    Knob(wakefulness: wake, picture: picture, isPressed: isPressed).padding(.top, StandView.switchTop)
                }
                .padding(.top, StandView.top)
        }
        .frame(width: 340)
        .background { Fade(wakefulness: wake) { Rectangle().fill($0.background) } }
        .accessibilityHidden(true)
    }
}

/// The pictures between asleep and awake, made by scripts/make-frames.py.
private enum Frames {
    private static let files: [Data] = (0..<48).map { index in
        let name = String(format: "%02d", index)
        guard let url = Bundle.main.url(forResource: name, withExtension: "jpg", subdirectory: "Frames"),
              let file = try? Data(contentsOf: url) else { fatalError("Missing frame \(name)") }
        return file
    }
    private static var shown: (index: Int, image: Image)?

    /// Keeps only the picture on screen, and not its image source either, which remembers what it made.
    /// The system holds an unpacked copy of every picture that is kept, 2 MB each.
    static func image(at wake: Double) -> Image {
        let index = Int((wake * Double(files.count - 1)).rounded())
        if let shown, shown.index == index { return shown.image }
        guard let source = CGImageSourceCreateWithData(files[index] as CFData, nil),
              let picture = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
            fatalError("Unreadable frame \(index)")
        }
        let image = Image(decorative: picture, scale: 2)
        shown = (index, image)
        return image
    }
}
