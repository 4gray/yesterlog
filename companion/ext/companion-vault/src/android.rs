//! Android: the text is sealed with AES-GCM under a key that never leaves the
//! Android Keystore, in a file that is left out of backups.

use std::{fs, io::ErrorKind, path::PathBuf};

use nsh::jni::{
    JNIEnv,
    errors::Result as JniResult,
    objects::{JByteArray, JObject, JString, JValue},
};

const KEYSTORE: &str = "AndroidKeyStore";
const ALIAS: &str = "jira-login";
const FILE: &str = "jira-login";
const CIPHER: &str = "AES/GCM/NoPadding";
/// The nonce the Keystore makes for AES-GCM, kept in front of the sealed text.
const NONCE: usize = 12;
const TAG_BITS: i32 = 128;
/// `KeyProperties.PURPOSE_ENCRYPT | PURPOSE_DECRYPT`.
const PURPOSES: i32 = 1 | 2;
/// `Cipher.ENCRYPT_MODE` and `DECRYPT_MODE`.
const ENCRYPT: i32 = 1;
const DECRYPT: i32 = 2;

pub fn read() -> Result<Option<String>, String> {
    let sealed = match fs::read(path()?) {
        Ok(sealed) => sealed,
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error.to_string()),
    };
    let Some((nonce, text)) = sealed.split_at_checked(NONCE) else {
        return Ok(None);
    };
    let plain = nsh::with_env(|env| {
        let Some(key) = stored_key(env)? else {
            return Ok(None);
        };
        let nonce = env.byte_array_from_slice(nonce)?;
        let spec = env.new_object(
            "javax/crypto/spec/GCMParameterSpec",
            "(I[B)V",
            &[JValue::Int(TAG_BITS), JValue::Object(&nonce)],
        )?;
        let cipher = cipher(env)?;
        env.call_method(
            &cipher,
            "init",
            "(ILjava/security/Key;Ljava/security/spec/AlgorithmParameterSpec;)V",
            &[
                JValue::Int(DECRYPT),
                JValue::Object(&key),
                JValue::Object(&spec),
            ],
        )?;
        finish(env, &cipher, text).map(Some)
    })
    .map_err(describe)?;
    plain
        .map(|bytes| String::from_utf8(bytes).map_err(|e| e.to_string()))
        .transpose()
}

pub fn write(text: &str) -> Result<(), String> {
    let sealed = nsh::with_env(|env| {
        let key = match stored_key(env)? {
            Some(key) => key,
            None => new_key(env)?,
        };
        let cipher = cipher(env)?;
        env.call_method(
            &cipher,
            "init",
            "(ILjava/security/Key;)V",
            &[JValue::Int(ENCRYPT), JValue::Object(&key)],
        )?;
        let text = finish(env, &cipher, text.as_bytes())?;
        let nonce = JByteArray::from(env.call_method(&cipher, "getIV", "()[B", &[])?.l()?);
        let mut sealed = env.convert_byte_array(&nonce)?;
        sealed.extend(text);
        Ok(sealed)
    })
    .map_err(describe)?;
    fs::write(path()?, sealed).map_err(|e| e.to_string())
}

pub fn clear() -> Result<(), String> {
    match fs::remove_file(path()?) {
        Err(error) if error.kind() != ErrorKind::NotFound => return Err(error.to_string()),
        _ => {}
    }
    nsh::with_env(|env| {
        let store = keystore(env)?;
        let alias = env.new_string(ALIAS)?;
        env.call_method(
            &store,
            "deleteEntry",
            "(Ljava/lang/String;)V",
            &[JValue::Object(&alias)],
        )?;
        Ok(())
    })
    .map_err(describe)
}

/// `Context.getNoBackupFilesDir()`: the app's own, never copied to another device.
fn path() -> Result<PathBuf, String> {
    let folder = nsh::with_env(|env| {
        // SAFETY: NSH keeps the application context for the life of the process.
        let context = unsafe { JObject::from_raw(ndk_context::android_context().context().cast()) };
        let folder = env
            .call_method(&context, "getNoBackupFilesDir", "()Ljava/io/File;", &[])?
            .l()?;
        let name = env
            .call_method(&folder, "getAbsolutePath", "()Ljava/lang/String;", &[])?
            .l()?;
        let name: String = env.get_string(&JString::from(name))?.into();
        Ok(name)
    })
    .map_err(describe)?;
    Ok(PathBuf::from(folder).join(FILE))
}

fn keystore<'a>(env: &mut JNIEnv<'a>) -> JniResult<JObject<'a>> {
    let name = env.new_string(KEYSTORE)?;
    let store = env
        .call_static_method(
            "java/security/KeyStore",
            "getInstance",
            "(Ljava/lang/String;)Ljava/security/KeyStore;",
            &[JValue::Object(&name)],
        )?
        .l()?;
    env.call_method(
        &store,
        "load",
        "(Ljava/security/KeyStore$LoadStoreParameter;)V",
        &[JValue::Object(&JObject::null())],
    )?;
    Ok(store)
}

fn stored_key<'a>(env: &mut JNIEnv<'a>) -> JniResult<Option<JObject<'a>>> {
    let store = keystore(env)?;
    let alias = env.new_string(ALIAS)?;
    let key = env
        .call_method(
            &store,
            "getKey",
            "(Ljava/lang/String;[C)Ljava/security/Key;",
            &[JValue::Object(&alias), JValue::Object(&JObject::null())],
        )?
        .l()?;
    Ok((!key.is_null()).then_some(key))
}

fn new_key<'a>(env: &mut JNIEnv<'a>) -> JniResult<JObject<'a>> {
    let alias = env.new_string(ALIAS)?;
    let builder = env.new_object(
        "android/security/keystore/KeyGenParameterSpec$Builder",
        "(Ljava/lang/String;I)V",
        &[JValue::Object(&alias), JValue::Int(PURPOSES)],
    )?;
    for (method, value) in [
        ("setBlockModes", "GCM"),
        ("setEncryptionPaddings", "NoPadding"),
    ] {
        let value = env.new_string(value)?;
        let values = env.new_object_array(1, "java/lang/String", &value)?;
        env.call_method(
            &builder,
            method,
            "([Ljava/lang/String;)Landroid/security/keystore/KeyGenParameterSpec$Builder;",
            &[JValue::Object(&values)],
        )?;
    }
    let spec = env
        .call_method(
            &builder,
            "build",
            "()Landroid/security/keystore/KeyGenParameterSpec;",
            &[],
        )?
        .l()?;
    let algorithm = env.new_string("AES")?;
    let provider = env.new_string(KEYSTORE)?;
    let generator = env
        .call_static_method(
            "javax/crypto/KeyGenerator",
            "getInstance",
            "(Ljava/lang/String;Ljava/lang/String;)Ljavax/crypto/KeyGenerator;",
            &[JValue::Object(&algorithm), JValue::Object(&provider)],
        )?
        .l()?;
    env.call_method(
        &generator,
        "init",
        "(Ljava/security/spec/AlgorithmParameterSpec;)V",
        &[JValue::Object(&spec)],
    )?;
    env.call_method(&generator, "generateKey", "()Ljavax/crypto/SecretKey;", &[])?
        .l()
}

fn cipher<'a>(env: &mut JNIEnv<'a>) -> JniResult<JObject<'a>> {
    let name = env.new_string(CIPHER)?;
    env.call_static_method(
        "javax/crypto/Cipher",
        "getInstance",
        "(Ljava/lang/String;)Ljavax/crypto/Cipher;",
        &[JValue::Object(&name)],
    )?
    .l()
}

fn finish(env: &mut JNIEnv<'_>, cipher: &JObject<'_>, bytes: &[u8]) -> JniResult<Vec<u8>> {
    let bytes = env.byte_array_from_slice(bytes)?;
    let done = env
        .call_method(cipher, "doFinal", "([B)[B", &[JValue::Object(&bytes)])?
        .l()?;
    env.convert_byte_array(JByteArray::from(done))
}

fn describe(error: nsh::jni::errors::Error) -> String {
    format!("Keystore error: {error}")
}
