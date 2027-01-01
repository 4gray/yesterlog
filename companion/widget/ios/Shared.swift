import Foundation
import Security

/// The Keychain items ext/companion-vault/src/widget_ios.rs leaves for the widget.
/// It can read only those: the app's own login is in another access group.
enum Shared {
    struct Login: Decodable {
        let site: String
        let email: String
        let token: String
        let accountId: String
    }

    private static func query(_ account: String) -> [CFString: Any] {
        [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: "io.github.fourgray.yesterlog.companion.widget",
            kSecAttrAccount: account,
        ]
    }

    private static func read(_ account: String) -> Data? {
        var query = query(account)
        query[kSecReturnData] = true
        var found: CFTypeRef?
        return SecItemCopyMatching(query as CFDictionary, &found) == errSecSuccess ? found as? Data : nil
    }

    static func day() -> Day? {
        read("day").flatMap { try? JSONDecoder().decode(Day.self, from: $0) }
    }

    /// Nil when nobody is signed in, and while the phone is locked.
    static func login() -> Login? {
        read("login").flatMap { try? JSONDecoder().decode(Login.self, from: $0) }
    }

    /// Keeps a reading from Jira, unless the app wrote something newer meanwhile.
    static func renew(_ before: Day, with day: Day) {
        guard Shared.day() == before, let data = try? JSONEncoder().encode(day) else { return }
        SecItemUpdate(query("day") as CFDictionary, [kSecValueData: data] as CFDictionary)
    }
}
