//! The iOS Keychain.

use security_framework::{
    access_control::{ProtectionMode, SecAccessControl},
    base::Error,
    passwords::{
        PasswordOptions, delete_generic_password, get_generic_password,
        set_generic_password_options,
    },
};

const SERVICE: &str = "io.github.fourgray.yesterlog.companion";
const ACCOUNT: &str = "jira-login";
/// `errSecItemNotFound`.
const NOT_FOUND: i32 = -25300;

pub fn read() -> Result<Option<String>, String> {
    match get_generic_password(SERVICE, ACCOUNT) {
        Ok(bytes) => String::from_utf8(bytes)
            .map(Some)
            .map_err(|e| e.to_string()),
        Err(error) if error.code() == NOT_FOUND => Ok(None),
        Err(error) => Err(describe(error)),
    }
}

/// Deletes first: the Keychain does not change the protection of an item it already has.
pub fn write(text: &str) -> Result<(), String> {
    clear()?;
    let protection = SecAccessControl::create_with_protection(
        Some(ProtectionMode::AccessibleWhenUnlockedThisDeviceOnly),
        0,
    )
    .map_err(describe)?;
    let mut options = PasswordOptions::new_generic_password(SERVICE, ACCOUNT);
    options.set_access_control(protection);
    set_generic_password_options(text.as_bytes(), options).map_err(describe)
}

pub fn clear() -> Result<(), String> {
    match delete_generic_password(SERVICE, ACCOUNT) {
        Err(error) if error.code() != NOT_FOUND => Err(describe(error)),
        _ => Ok(()),
    }
}

fn describe(error: Error) -> String {
    format!("Keychain error {}: {error}", error.code())
}
