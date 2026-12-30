package com.myteam.cam.data.network

import com.myteam.cam.BuildConfig
import com.myteam.cam.data.EmployeeSession
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.util.concurrent.TimeUnit

data class ServerTimeResponse(
    val epochMs: Long,
    val serverTimeWita: String,
    val workDate: String
)

data class ProofUploadResponse(
    val photoUrl: String,
    val photoHash: String
)

data class TodayAttendanceItem(
    val id: String,
    val clockType: String,
    val serverCapturedAt: String,
    val attendanceStatus: String,
    val distanceFromOfficeM: Double,
    val lateMinutes: Int
)

data class TodayAttendanceResponse(
    val workDate: String,
    val shiftLabel: String,
    val overrideStatus: String?,
    val overrideNote: String?,
    val hrAdminWa: String,
    val logs: List<TodayAttendanceItem>
)

class MyTeamApiClient(
    private val baseUrl: String = BuildConfig.API_BASE_URL.trimEnd('/')
) {
    private val jsonMedia = "application/json; charset=utf-8".toMediaType()
    private val webpMedia = "image/webp".toMediaType()

    private val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(25, TimeUnit.SECONDS)
        .build()

    suspend fun fetchServerTime(): ServerTimeResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("$baseUrl/api/server-time")
            .get()
            .build()

        client.newCall(req).execute().use { res ->
            val body = res.body?.string().orEmpty()
            if (!res.isSuccessful) throw IOException(parseError(body, res.code))
            val json = JSONObject(body)
            ServerTimeResponse(
                epochMs = json.getLong("epoch_ms"),
                serverTimeWita = json.getString("server_time_wita"),
                workDate = json.getString("work_date")
            )
        }
    }

    suspend fun employeeLogin(
        nip: String,
        password: String,
        deviceIdHash: String
    ): EmployeeSession = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("nip", nip.trim())
            put("password", password)
            put("device_id_hash", deviceIdHash)
        }
        val req = Request.Builder()
            .url("$baseUrl/api/auth/employee-login")
            .post(payload.toString().toRequestBody(jsonMedia))
            .build()

        client.newCall(req).execute().use { res ->
            val body = res.body?.string().orEmpty()
            if (!res.isSuccessful) throw IOException(parseError(body, res.code))
            val json = JSONObject(body)
            val emp = json.getJSONObject("employee")
            val comp = json.getJSONObject("company")
            EmployeeSession(
                accessToken = json.getString("access_token"),
                employeeId = emp.getString("id"),
                nip = emp.getString("nip"),
                fullName = emp.getString("full_name"),
                divisionName = emp.optString("division_name", "-"),
                deviceIdHash = emp.getString("device_id_hash"),
                companyName = comp.getString("name"),
                officeLat = comp.getDouble("office_lat"),
                officeLng = comp.getDouble("office_lng"),
                geofenceRadiusM = comp.getInt("geofence_radius_m"),
                hrAdminWa = json.optString("hr_admin_wa", "628113800002")
            )
        }
    }

    suspend fun uploadWebpProof(
        token: String,
        webpFile: File
    ): ProofUploadResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("$baseUrl/api/attendance/proof-upload")
            .header("Authorization", "Bearer $token")
            .post(webpFile.asRequestBody(webpMedia))
            .build()

        client.newCall(req).execute().use { res ->
            val body = res.body?.string().orEmpty()
            if (!res.isSuccessful) throw IOException(parseError(body, res.code))
            val json = JSONObject(body)
            ProofUploadResponse(
                photoUrl = json.getString("photo_url"),
                photoHash = json.getString("photo_hash")
            )
        }
    }

    suspend fun submitClock(
        token: String,
        clockType: String,
        photoUrl: String,
        photoHash: String,
        latitude: Double,
        longitude: Double,
        gpsAccuracyM: Float,
        addressText: String,
        deviceIdHash: String,
        isMockLocation: Boolean,
        idempotencyKey: String
    ): Int = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("clock_type", clockType)
            put("photo_url", photoUrl)
            put("photo_hash", photoHash)
            put("latitude", latitude)
            put("longitude", longitude)
            put("gps_accuracy_m", gpsAccuracyM.toDouble())
            put("address_text", addressText)
            put("device_id_hash", deviceIdHash)
            put("is_mock_location", isMockLocation)
            put("idempotency_key", idempotencyKey)
        }

        val req = Request.Builder()
            .url("$baseUrl/api/attendance/clock")
            .header("Authorization", "Bearer $token")
            .post(payload.toString().toRequestBody(jsonMedia))
            .build()

        client.newCall(req).execute().use { res ->
            val body = res.body?.string().orEmpty()
            if (!res.isSuccessful) throw IOException(parseError(body, res.code))
            res.code
        }
    }

    suspend fun fetchTodayAttendance(token: String): TodayAttendanceResponse =
        withContext(Dispatchers.IO) {
            val req = Request.Builder()
                .url("$baseUrl/api/attendance/today")
                .header("Authorization", "Bearer $token")
                .get()
                .build()

            client.newCall(req).execute().use { res ->
                val body = res.body?.string().orEmpty()
                if (!res.isSuccessful) throw IOException(parseError(body, res.code))
                val json = JSONObject(body)
                val shiftObj = json.optJSONObject("shift")
                val shiftLabel = if (shiftObj != null) {
                    "${shiftObj.optString("name")} (${shiftObj.optString("start_time").take(5)}–${shiftObj.optString("end_time").take(5)})"
                } else {
                    "Shift Reguler"
                }

                val logsArray = json.optJSONArray("logs")
                val logs = mutableListOf<TodayAttendanceItem>()
                if (logsArray != null) {
                    for (i in 0 until logsArray.length()) {
                        val item = logsArray.getJSONObject(i)
                        logs.add(
                            TodayAttendanceItem(
                                id = item.getString("id"),
                                clockType = item.getString("clock_type"),
                                serverCapturedAt = item.getString("server_captured_at"),
                                attendanceStatus = item.getString("attendance_status"),
                                distanceFromOfficeM = item.optDouble("distance_from_office_m", 0.0),
                                lateMinutes = item.optInt("late_minutes", 0)
                            )
                        )
                    }
                }

                TodayAttendanceResponse(
                    workDate = json.getString("work_date"),
                    shiftLabel = shiftLabel,
                    overrideStatus = json.optString("override_status").takeIf { it.isNotEmpty() && it != "null" },
                    overrideNote = json.optString("override_note").takeIf { it.isNotEmpty() && it != "null" },
                    hrAdminWa = json.optString("hr_admin_wa", "628113800002"),
                    logs = logs
                )
            }
        }

    private fun parseError(body: String, code: Int): String {
        return try {
            val json = JSONObject(body)
            json.optString("message").ifBlank { json.optString("error", "HTTP $code") }
        } catch (_: Exception) {
            "HTTP $code"
        }
    }
}
