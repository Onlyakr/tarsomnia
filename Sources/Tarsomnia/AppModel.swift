import IOKit.pwr_mgt
import Observation

@Observable
final class AppModel {
    /// macOS drops the assertion by itself if the app quits or crashes.
    private var assertionID: IOPMAssertionID?

    var isOn: Bool {
        get { assertionID != nil }
        set {
            guard newValue != isOn else { return }
            if let assertionID {
                IOPMAssertionRelease(assertionID)
                self.assertionID = nil
            } else {
                var id = IOPMAssertionID(0)
                let result = IOPMAssertionCreateWithName(
                    kIOPMAssertionTypePreventUserIdleDisplaySleep as CFString,
                    IOPMAssertionLevel(kIOPMAssertionLevelOn), "Tarsomnia is awake" as CFString, &id)
                if result == kIOReturnSuccess { assertionID = id }
            }
        }
    }
}
