package com.myteam.cam.location

import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

object HaversineCalculator {
    private const val EARTH_RADIUS_M = 6371000.0
    const val MAX_ALLOWED_GPS_ACCURACY_M = 50f

    fun distanceMeters(
        lat1: Double,
        lng1: Double,
        lat2: Double,
        lng2: Double
    ): Double {
        val dLat = Math.toRadians(lat2 - lat1)
        val dLng = Math.toRadians(lng2 - lng1)
        val a = sin(dLat / 2.0).pow(2) +
            cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) * sin(dLng / 2.0).pow(2)
        val clamped = min(1.0, max(0.0, a))
        val c = 2.0 * asin(sqrt(clamped))
        return (EARTH_RADIUS_M * c * 100.0).roundToInt() / 100.0
    }

    fun canAllowShutter(isMockLocation: Boolean, accuracyMeters: Float?): Boolean {
        if (isMockLocation) return false
        if (accuracyMeters == null || accuracyMeters <= 0f) return false
        return accuracyMeters <= MAX_ALLOWED_GPS_ACCURACY_M
    }
}
