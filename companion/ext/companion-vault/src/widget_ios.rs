//! iOS: the widget is a program of its own, so its day and login are in a
//! Keychain group that both can read. The app's own login is not in it.

use security_framework::{
    access_control::{ProtectionMode, SecAccessControl},
    base::Error,
    passwords::{
        PasswordOptions, delete_generic_password_options, generic_password,
        set_generic_password_options,
    },
};

/// Also in nsh.json: the app's and the widget's `keychain-access-groups`.
const GROUP: &str = "CSX8YFB2DM.io.github.fourgray.yesterlog.companion.widget";
/// Also in widget/ios/Shared.swift.
const SERVICE: &str = "io.github.fourgray.yesterlog.companion.widget";
const DAY: &str = "day";
const LOGIN: &str = "login";
/// `errSecItemNotFound`.
const NOT_FOUND: i32 = -25300;

unsafe extern "C" {
    /// src/reload.swift
    fn yesterlog_reload_widgets();
}

pub fn read() -> Result<Option<String>, String> {
    match generic_password(item(DAY)) {
        Ok(bytes) => String::from_utf8(bytes)
            .map(Some)
            .map_err(|e| e.to_string()),
        Err(error) if error.code() == NOT_FOUND => Ok(None),
        Err(error) => Err(describe(error)),
    }
}

pub fn write(day: &str, login: &str) -> Result<(), String> {
    // The widget may be drawn while the phone is locked; the token is not needed then.
    put(
        DAY,
        day,
        ProtectionMode::AccessibleAfterFirstUnlockThisDeviceOnly,
    )?;
    put(
        LOGIN,
        login,
        ProtectionMode::AccessibleWhenUnlockedThisDeviceOnly,
    )?;
    // SAFETY: takes nothing and may be called from any thread.
    unsafe { yesterlog_reload_widgets() };
    Ok(())
}

fn put(account: &str, text: &str, protection: ProtectionMode) -> Result<(), String> {
    if text.is_empty() {
        return match delete_generic_password_options(item(account)) {
            Err(error) if error.code() != NOT_FOUND => Err(describe(error)),
            _ => Ok(()),
        };
    }
    let mut options = item(account);
    options.set_access_control(
        SecAccessControl::create_with_protection(Some(protection), 0).map_err(describe)?,
    );
    set_generic_password_options(text.as_bytes(), options).map_err(describe)
}

fn item(account: &str) -> PasswordOptions {
    let mut options = PasswordOptions::new_generic_password(SERVICE, account);
    options.set_access_group(GROUP);
    options
}

fn describe(error: Error) -> String {
    format!("Keychain error {}: {error}", error.code())
}
