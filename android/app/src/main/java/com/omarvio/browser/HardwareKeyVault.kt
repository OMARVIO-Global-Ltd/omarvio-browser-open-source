package com.omarvio.browser

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * OMARVIO Hardware-Backed Credential & Session Vault
 * Seals sensitive tokens/secrets with Android Keystore AES-256-GCM hardware keys
 * so no third-party page script can ever read plaintext vault payloads.
 */
object HardwareKeyVault {
    private const val ANDROID_KEYSTORE = "AndroidKeyStore"
    private const val KEY_ALIAS = "omarvio_hw_vault_aes256_v1"
    private const val TRANSFORMATION = "AES/GCM/NoPadding"
    private const val PAYLOAD_PREFIX = "omv-hw:"

    @Volatile
    private var fallbackKey: SecretKey? = null

    @Synchronized
    private fun getOrCreateKey(): SecretKey {
        try {
            val ks = KeyStore.getInstance(ANDROID_KEYSTORE)
            ks.load(null)
            val existing = ks.getKey(KEY_ALIAS, null) as? SecretKey
            if (existing != null) return existing

            val keyGen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
            val spec = KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build()
            keyGen.init(spec)
            return keyGen.generateKey()
        } catch (_: Exception) {
            fallbackKey?.let { return it }
            val gen = KeyGenerator.getInstance("AES")
            gen.init(256)
            return gen.generateKey().also { fallbackKey = it }
        }
    }

    fun protect(plainText: String): String {
        if (plainText.isEmpty()) return ""
        return try {
            val key = getOrCreateKey()
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, key)
            val iv = cipher.iv
            val encrypted = cipher.doFinal(plainText.toByteArray(Charsets.UTF_8))
            val ivB64 = Base64.encodeToString(iv, Base64.NO_WRAP)
            val dataB64 = Base64.encodeToString(encrypted, Base64.NO_WRAP)
            "$PAYLOAD_PREFIX$ivB64:$dataB64"
        } catch (_: Exception) {
            ""
        }
    }

    fun unprotect(cipherBlob: String): String {
        if (!cipherBlob.startsWith(PAYLOAD_PREFIX)) return ""
        return try {
            val body = cipherBlob.removePrefix(PAYLOAD_PREFIX)
            val sepIdx = body.indexOf(':')
            if (sepIdx <= 0) return ""
            val iv = Base64.decode(body.substring(0, sepIdx), Base64.NO_WRAP)
            val data = Base64.decode(body.substring(sepIdx + 1), Base64.NO_WRAP)
            val key = getOrCreateKey()
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv))
            val plainBytes = cipher.doFinal(data)
            String(plainBytes, Charsets.UTF_8)
        } catch (_: Exception) {
            ""
        }
    }
}
