package com.myteam.cam.location

import android.annotation.SuppressLint
import android.content.Context
import android.location.Geocoder
import android.location.Location
import android.os.Build
import android.os.Looper
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import java.util.Locale

data class GpsSnapshot(
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val accuracyMeters: Float? = null,
    val isMockLocation: Boolean = false,
    val distanceFromOfficeM: Double? = null,
    val isWithinRadius: Boolean = false,
    val addressText: String = "Mencari sinyal GPS presisi tinggi...",
    val hasFix: Boolean = false
) {
    val isValidForCapture: Boolean
        get() = hasFix && HaversineCalculator.canAllowShutter(isMockLocation, accuracyMeters)

    val isWeakSignal: Boolean
        get() = hasFix && !isMockLocation && (accuracyMeters ?: 999f) in 25f..50f
}

class AntiFraudLocationManager(private val context: Context) {
    private val fusedClient = LocationServices.getFusedLocationProviderClient(context)

    @SuppressLint("MissingPermission")
    fun observeLocation(
        officeLat: Double,
        officeLng: Double,
        geofenceRadiusM: Int
    ): Flow<GpsSnapshot> = callbackFlow {
        val request = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 3000L)
            .setMinUpdateIntervalMillis(1500L)
            .setWaitForAccurateLocation(true)
            .build()

        val callback = object : LocationCallback() {
            override fun onLocationResult(result: LocationResult) {
                val loc = result.lastLocation ?: return
                val isMock = detectMockLocation(loc)
                val distM = HaversineCalculator.distanceMeters(
                    loc.latitude,
                    loc.longitude,
                    officeLat,
                    officeLng
                )
                val address = resolveAddress(loc.latitude, loc.longitude)
                trySend(
                    GpsSnapshot(
                        latitude = loc.latitude,
                        longitude = loc.longitude,
                        accuracyMeters = loc.accuracy,
                        isMockLocation = isMock,
                        distanceFromOfficeM = distM,
                        isWithinRadius = distM <= geofenceRadiusM,
                        addressText = address,
                        hasFix = true
                    )
                )
            }
        }

        fusedClient.requestLocationUpdates(request, callback, Looper.getMainLooper())
        awaitClose {
            fusedClient.removeLocationUpdates(callback)
        }
    }

    @Suppress("DEPRECATION")
    private fun detectMockLocation(location: Location): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            location.isMock
        } else {
            location.isFromMockProvider
        }
    }

    @Suppress("DEPRECATION")
    private fun resolveAddress(lat: Double, lng: Double): String {
        return try {
            val geocoder = Geocoder(context, Locale("id", "ID"))
            val addresses = geocoder.getFromLocation(lat, lng, 1)
            addresses?.firstOrNull()?.getAddressLine(0)
                ?: "%.6f, %.6f".format(Locale.US, lat, lng)
        } catch (_: Exception) {
            "%.6f, %.6f".format(Locale.US, lat, lng)
        }
    }
}
