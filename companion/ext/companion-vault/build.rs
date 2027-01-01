//! Compiles src/reload.swift for iOS. NSH links it into the app.

use std::{env, path::PathBuf, process::Command};

const SOURCE: &str = "src/reload.swift";

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    println!("cargo:rerun-if-changed={SOURCE}");
    if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("ios") {
        return;
    }
    let arch = match env::var("CARGO_CFG_TARGET_ARCH").as_deref() {
        Ok("aarch64") => "arm64",
        _ => "x86_64",
    };
    let is_simulator = arch == "x86_64" || env::var("CARGO_CFG_TARGET_ABI").as_deref() == Ok("sim");
    let (sdk, suffix) = if is_simulator {
        ("iphonesimulator", "-simulator")
    } else {
        ("iphoneos", "")
    };
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    let status = Command::new("xcrun")
        // Cargo may pass on the Mac's own SDK.
        .env_remove("SDKROOT")
        .args([
            "--sdk",
            sdk,
            "swiftc",
            "-O",
            "-parse-as-library",
            "-emit-library",
            "-static",
        ])
        .args(["-module-name", "YesterlogReload"])
        .args(["-target", &format!("{arch}-apple-ios15.0{suffix}")])
        .arg(SOURCE)
        .arg("-o")
        .arg(out.join("libyesterlog_reload.a"))
        .status()
        .expect("run xcrun swiftc");
    assert!(status.success(), "swiftc failed");

    println!("cargo:rustc-link-search=native={}", out.display());
    println!("cargo:rustc-link-lib=static=yesterlog_reload");
    println!("cargo:rustc-link-lib=framework=WidgetKit");
    // The libraries a Swift object asks the linker for by itself.
    let found = Command::new("xcrun")
        .args(["--sdk", sdk, "--show-sdk-path"])
        .env_remove("SDKROOT")
        .output()
        .expect("run xcrun");
    let sdk_path = String::from_utf8(found.stdout).expect("SDK path");
    println!(
        "cargo:rustc-link-search=native={}/usr/lib/swift",
        sdk_path.trim()
    );
    let found = Command::new("xcrun")
        .args(["--find", "swiftc"])
        .output()
        .expect("run xcrun");
    let swiftc = PathBuf::from(String::from_utf8(found.stdout).expect("swiftc path").trim());
    println!(
        "cargo:rustc-link-search=native={}",
        swiftc
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .join("lib/swift")
            .join(sdk)
            .display()
    );
}
