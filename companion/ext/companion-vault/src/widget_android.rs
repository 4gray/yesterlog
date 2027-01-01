//! Android: the widget runs inside the app, in Java (widget/android), and
//! opens the app's own login itself.

use nsh::jni::{
    JNIEnv,
    errors::Result as JniResult,
    objects::{JClass, JObject, JString, JValue},
};

const WIDGET: &str = "io.github.fourgray.yesterlog.TodayWidget";

pub fn read() -> Result<Option<String>, String> {
    nsh::with_env(|env| {
        let context = context();
        let widget = widget(env, &context)?;
        let text = env
            .call_static_method(
                &widget,
                "read",
                "(Landroid/content/Context;)Ljava/lang/String;",
                &[JValue::Object(&context)],
            )?
            .l()?;
        if text.is_null() {
            return Ok(None);
        }
        Ok(Some(env.get_string(&JString::from(text))?.into()))
    })
    .map_err(describe)
}

pub fn write(day: &str, _login: &str) -> Result<(), String> {
    nsh::with_env(|env| {
        let context = context();
        let widget = widget(env, &context)?;
        let day = env.new_string(day)?;
        env.call_static_method(
            &widget,
            "write",
            "(Landroid/content/Context;Ljava/lang/String;)V",
            &[JValue::Object(&context), JValue::Object(&day)],
        )?;
        Ok(())
    })
    .map_err(describe)
}

fn context() -> JObject<'static> {
    // SAFETY: NSH keeps the application context for the life of the process.
    unsafe { JObject::from_raw(ndk_context::android_context().context().cast()) }
}

/// A thread Rust started finds only the system's classes by name.
fn widget<'a>(env: &mut JNIEnv<'a>, context: &JObject<'_>) -> JniResult<JClass<'a>> {
    let loader = env
        .call_method(context, "getClassLoader", "()Ljava/lang/ClassLoader;", &[])?
        .l()?;
    let name = env.new_string(WIDGET)?;
    let class = env
        .call_method(
            &loader,
            "loadClass",
            "(Ljava/lang/String;)Ljava/lang/Class;",
            &[JValue::Object(&name)],
        )?
        .l()?;
    Ok(JClass::from(class))
}

fn describe(error: nsh::jni::errors::Error) -> String {
    format!("Widget error: {error}")
}
