//! The phone's Jira login in the store the system has for secrets: the iOS
//! Keychain or the Android Keystore. It never leaves this device.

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
        blocking(move || store::write(&text))
            .await
            .map_err(|e| e.to_string())?
    }

    /// Removes the stored text.
    pub async fn clear() -> Result<(), String> {
        blocking(store::clear).await.map_err(|e| e.to_string())?
    }
}

/// What the home screen widget shows and how it reads Jira.
#[module]
pub struct Widget;

#[module]
impl Widget {
    /// The day the widget shows, or null before the first one.
    pub async fn read() -> Result<Option<String>, String> {
        blocking(widget::read).await.map_err(|e| e.to_string())?
    }

    /// Replaces the day and the login and draws the widget again. Empty texts remove them.
    pub async fn write(day: String, login: String) -> Result<(), String> {
        blocking(move || widget::write(&day, &login))
            .await
            .map_err(|e| e.to_string())?
    }
}

#[native_module("companion-vault")]
fn native(registry: &mut Registry) {
    registry.module::<Vault>();
    registry.module::<Widget>();
}

#[cfg_attr(target_os = "ios", path = "ios.rs")]
#[cfg_attr(target_os = "android", path = "android.rs")]
#[cfg_attr(
    not(any(target_os = "ios", target_os = "android")),
    path = "missing.rs"
)]
mod store;

#[cfg_attr(target_os = "ios", path = "widget_ios.rs")]
#[cfg_attr(target_os = "android", path = "widget_android.rs")]
#[cfg_attr(
    not(any(target_os = "ios", target_os = "android")),
    path = "widget_missing.rs"
)]
mod widget;
