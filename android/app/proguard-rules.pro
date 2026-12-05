# OMARVIO BROWSER - R8 Full Mode Keep Rules for WebView, JS Bridge & Jetpack Compose
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-dontwarn android.webkit.**
-dontwarn androidx.webkit.**
-dontwarn kotlinx.coroutines.**
-keep public class com.omarvio.browser.MainActivity
-keepclassmembers class com.omarvio.browser.MainActivity { *; }
-keep public class com.omarvio.browser.PwaAppActivity
-keepclassmembers class com.omarvio.browser.PwaAppActivity { *; }
-keep public class com.omarvio.browser.MediaPlaybackService
-keep class com.omarvio.browser.OmarvioJsBridge { *; }
-keep class com.omarvio.browser.OmarvioReaderBridge { *; }
-keep class com.omarvio.browser.OmarvioDownloadBridge { *; }
-keep class com.omarvio.browser.OmarvioNativeSearchBridge { *; }
-keep class com.omarvio.browser.OmarvioMediaBridge { *; }
-keepclassmembers class com.omarvio.browser.OmarvioJsBridge { *; }
-keepclassmembers class com.omarvio.browser.OmarvioReaderBridge { *; }
-keepclassmembers class com.omarvio.browser.OmarvioDownloadBridge { *; }
-keepclassmembers class com.omarvio.browser.OmarvioNativeSearchBridge { *; }
-keepclassmembers class com.omarvio.browser.OmarvioMediaBridge { *; }
-dontwarn android.hardware.biometrics.**
-dontwarn androidx.compose.**
-keep class kotlinx.coroutines.android.AndroidDispatcherFactory { *; }
-keep class kotlinx.coroutines.android.AndroidExceptionPreHandler { *; }
