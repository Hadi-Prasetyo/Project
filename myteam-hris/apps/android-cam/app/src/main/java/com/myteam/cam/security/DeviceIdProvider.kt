package com.myteam.cam.security

import android.annotation.SuppressLint
import android.content.Context
import android.provider.Settings
import java.security.MessageDigest

object DeviceIdProvider {
    /**
     * Computes a deterministic 64-character lowercase SHA-256 hex digest from ANDROID_ID
     * used for single-device binding to prevent buddy punching (titip absen).
     */
    @SuppressLint("HardwareIds")
    fun getDeviceIdHash(context: Context): String {
        val rawAndroidId = Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ANDROID_ID
        ) ?: "unknown-android-id"
        return sha256Hex(rawAndroidId)
    }

    fun sha256Hex(input: String): String {
        val bytes = MessageDigest.getInstance("SHA-256")
            .digest(input.toByteArray(Charsets.UTF_8))
        return bytes.joinToString(separator = "") { "%02x".format(it) }
    }

    fun sha256Hex(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        return digest.joinToString(separator = "") { "%02x".format(it) }
    }
}
