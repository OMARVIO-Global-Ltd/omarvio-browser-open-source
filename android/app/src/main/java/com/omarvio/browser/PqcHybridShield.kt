package com.omarvio.browser

import android.util.Base64
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * Android Hardware Vault Wrapper (v2.0.52+)
 * Delegates sealing directly to HardwareKeyVault (Android Keystore AES-256-GCM)
 * without a hardcoded-prefix outer wrapper. Keeps legacy `omv-hyb-v1:` unseal support
 * so previously stored blobs remain readable on upgrade.
 * Note: Web & Desktop JS vaults execute full FIPS 203 ML-KEM-768 via @noble/post-quantum.
 */
internal object PqcHybridShield {
    private const val LEGACY_PREFIX = "omv-hyb-v1:"

    fun algorithmLabel(): String = "Android Keystore AES-256-GCM (Web/Desktop: ML-KEM-768 + AES-GCM-256)"

    fun seal(plainText: String): String {
        if (plainText.isEmpty()) return ""
        return HardwareKeyVault.protect(plainText)
    }

    fun unseal(blob: String): String {
        if (!blob.startsWith(LEGACY_PREFIX)) return HardwareKeyVault.unprotect(blob)
        return try {
            val parts = blob.removePrefix(LEGACY_PREFIX).split(':')
            if (parts.size != 3) return ""
            val salt = Base64.decode(parts[0], Base64.NO_WRAP)
            val iv = Base64.decode(parts[1], Base64.NO_WRAP)
            val enc = Base64.decode(parts[2], Base64.NO_WRAP)
            val keyBytes = MessageDigest.getInstance("SHA-256").digest(
                "omarvio-hyb-v1:".toByteArray(Charsets.UTF_8) + salt
            )
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(keyBytes, "AES"), GCMParameterSpec(128, iv))
            val inner = String(cipher.doFinal(enc), Charsets.UTF_8)
            HardwareKeyVault.unprotect(inner)
        } catch (_: Exception) {
            ""
        }
    }
}
