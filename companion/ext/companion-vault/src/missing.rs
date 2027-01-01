//! `nsh.json` links this crate for iOS and Android only.

const MISSING: &str = "This system has no store for the login.";

pub fn read() -> Result<Option<String>, String> {
    Err(MISSING.to_owned())
}

pub fn write(_: &str) -> Result<(), String> {
    Err(MISSING.to_owned())
}

pub fn clear() -> Result<(), String> {
    Err(MISSING.to_owned())
}
