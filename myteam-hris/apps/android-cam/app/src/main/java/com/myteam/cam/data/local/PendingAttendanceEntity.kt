package com.myteam.cam.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "pending_attendance")
data class PendingAttendanceEntity(
    @PrimaryKey
    val idempotencyKey: String,
    val clockType: String, // "IN" | "OUT"
    val photoPath: String, // Stored strictly in cacheDir/proofs/
    val photoHash: String,
    val uploadedPhotoUrl: String? = null,
    val latitude: Double,
    val longitude: Double,
    val gpsAccuracyM: Float,
    val addressText: String,
    val deviceIdHash: String,
    val isMockLocation: Boolean,
    val serverTimeWitaDisplay: String,
    val syncStatus: String = "PENDING", // PENDING | UPLOADING | FAILED
    val retryCount: Int = 0
)
