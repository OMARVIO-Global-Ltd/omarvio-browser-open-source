import groovy.json.JsonSlurper
import org.gradle.api.GradleException

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val bindingFile = rootProject.file("../omarvio.binding.json")
@Suppress("UNCHECKED_CAST")
val bindingData: Map<String, Any?> = if (bindingFile.exists()) {
    JsonSlurper().parse(bindingFile) as Map<String, Any?>
} else {
    emptyMap()
}

@Suppress("UNCHECKED_CAST")
val signingMeta = bindingData["signing"] as? Map<String, Any?> ?: emptyMap()
val boundPackageName = (bindingData["packageName"] as? String)?.trim().orEmpty().ifEmpty { "com.omarvio.browser" }
val boundVersionName = (bindingData["version"] as? String)?.trim().orEmpty().ifEmpty { "2.0.0" }
val boundVersionCode = (bindingData["versionCode"] as? Number)?.toInt() ?: 1
// Strict release lock is enforced only during official CI signing (OMARVIO_STRICT_SIGNING=true).
// External security auditors compiling from the open-source snapshot may supply their own
// OMARVIO_KEYSTORE_* env vars / -PomarvioKeystorePath properties or fall back to debug signing.
val strictReleaseLock = System.getenv("OMARVIO_STRICT_SIGNING") == "true"

android {
    namespace = "com.omarvio.browser"
    compileSdk = 35

    defaultConfig {
        applicationId = boundPackageName
        minSdk = 26
        targetSdk = 35
        versionCode = (project.findProperty("versionCode") as String?)?.toIntOrNull() ?: boundVersionCode
        versionName = (project.findProperty("versionName") as String?)?.takeIf { it.isNotBlank() } ?: boundVersionName

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        resourceConfigurations.addAll(listOf("en", "bn"))
        ndk {
            abiFilters.addAll(listOf("arm64-v8a", "armeabi-v7a"))
        }
        vectorDrawables {
            useSupportLibrary = true
        }
    }

    signingConfigs {
        create("release") {
            val ksPath = System.getenv("OMARVIO_KEYSTORE_PATH")?.takeIf { it.isNotBlank() }
                ?: (project.findProperty("omarvioKeystorePath") as String?)?.takeIf { it.isNotBlank() }
            if (!ksPath.isNullOrBlank()) {
                val ksPass = System.getenv("OMARVIO_KEYSTORE_PASSWORD")
                    ?: (project.findProperty("omarvioKeystorePassword") as String?)
                    ?: ""
                storeFile = file(ksPath)
                storePassword = ksPass
                keyAlias = System.getenv("OMARVIO_KEY_ALIAS")?.takeIf { it.isNotBlank() }
                    ?: (project.findProperty("omarvioKeyAlias") as String?)?.takeIf { it.isNotBlank() }
                    ?: (signingMeta["keyAlias"] as? String ?: "omarvio")
                keyPassword = System.getenv("OMARVIO_KEY_PASSWORD")?.takeIf { it.isNotBlank() }
                    ?: (project.findProperty("omarvioKeyPassword") as String?)?.takeIf { it.isNotBlank() }
                    ?: ksPass
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val relConfig = signingConfigs.findByName("release")
            val hasReleaseKeystore = relConfig?.storeFile?.exists() == true
            if (strictReleaseLock && !hasReleaseKeystore) {
                throw GradleException(
                    "OMARVIO_STRICT_SIGNING is locked ON, but OMARVIO_KEYSTORE_PATH is missing! Set OMARVIO_KEYSTORE_* secrets before building official CI release."
                )
            }
            signingConfig = if (hasReleaseKeystore) {
                relConfig
            } else {
                signingConfigs.getByName("debug")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }

    composeOptions {
        kotlinCompilerExtensionVersion = "1.5.14"
    }

    packaging {
        jniLibs {
            useLegacyPackaging = true
        }
        resources {
            excludes += listOf(
                "/META-INF/{AL2.0,LGPL2.1}",
                "/META-INF/LICENSE*",
                "/META-INF/NOTICE*",
                "/META-INF/*.version",
                "/META-INF/*.kotlin_module",
                "/META-INF/versions/**",
                "**/*.kotlin_builtins",
                "DebugProbesKt.bin",
                "kotlin-tooling-metadata.json"
            )
        }
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.6")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation(platform("androidx.compose:compose-bom:2024.10.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    implementation("androidx.camera:camera-core:1.3.4")
    implementation("androidx.camera:camera-camera2:1.3.4")
    implementation("androidx.camera:camera-lifecycle:1.3.4")
    implementation("androidx.camera:camera-view:1.3.4")
    implementation("com.google.mlkit:barcode-scanning:17.3.0")
    implementation("com.google.mlkit:text-recognition:16.0.1")
}
