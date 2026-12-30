//! The phone's Jira login in the iOS Keychain: one item, readable only while
//! this device is unlocked, never synced or restored to another one.

use nsh_core::prelude::*;

/// One secret text kept by the system.
#[module]
pub struct Vault;

#[module]
impl Vault {
    /// The stored text, or null when there is none.
    pub async fn read() -> Result<Option<String>, String> {
        blocking(store::read).await.map_err(|e| e.to_string())?
    }

    /// Replaces the stored text.
    pub async fn write(text: String) -> Result<(), String> {
        blocking(move || store::write(&text)).await.map_err(|e| e.to_string())?
    }

    /// Removes the stored text.
    pub async fn clear() -> Result<(), String> {
        blocking(store::clear).await.map_err(|e| e.to_string())?
    }
}

#[native_module("companion-vault")]
fn native(registry: &mut Registry) {
    registry.module::<Vault>();
}

#[cfg(target_os = "ios")]
mod store {
    use security_framework::{
        access_control::{ProtectionMode, SecAccessControl},
        base::Error,
        passwords::{
            PasswordOptions, delete_generic_password, get_generic_password,
            set_generic_password_options,
        },
    };

    const SERVICE: &str = "com.4gray.yesterlog.companion";
    const ACCOUNT: &str = "jira-login";
    /// `errSecItemNotFound`.
    const NOT_FOUND: i32 = -25300;

    pub fn read() -> Result<Option<String>, String> {
        match get_generic_password(SERVICE, ACCOUNT) {
            Ok(bytes) => String::from_utf8(bytes).map(Some).map_err(|e| e.to_string()),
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
}

/// `nsh.json` links this crate for iOS only.
#[cfg(not(target_os = "ios"))]
mod store {
    const MISSING: &str = "The Keychain is only on iOS.";

    pub fn read() -> Result<Option<String>, String> {
        Err(MISSING.to_owned())
    }
    pub fn write(_: &str) -> Result<(), String> {
        Err(MISSING.to_owned())
    }
    pub fn clear() -> Result<(), String> {
        Err(MISSING.to_owned())
    }
}
