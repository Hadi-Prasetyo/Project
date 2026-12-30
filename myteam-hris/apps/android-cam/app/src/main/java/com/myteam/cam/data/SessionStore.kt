package com.myteam.cam.data

import android.content.Context

data class EmployeeSession(
    val accessToken: String,
    val employeeId: String,
    val nip: String,
    val fullName: String,
    val divisionName: String,
    val deviceIdHash: String,
    val companyName: String,
    val officeLat: Double,
    val officeLng: Double,
    val geofenceRadiusM: Int,
    val hrAdminWa: String
)

class SessionStore(context: Context) {
    private val prefs = context.getSharedPreferences("myteam_cam_session", Context.MODE_PRIVATE)

    fun saveSession(session: EmployeeSession) {
        prefs.edit()
            .putString("access_token", session.accessToken)
            .putString("employee_id", session.employeeId)
            .putString("nip", session.nip)
            .putString("full_name", session.fullName)
            .putString("division_name", session.divisionName)
            .putString("device_id_hash", session.deviceIdHash)
            .putString("company_name", session.companyName)
            .putString("office_lat", session.officeLat.toString())
            .putString("office_lng", session.officeLng.toString())
            .putInt("geofence_radius_m", session.geofenceRadiusM)
            .putString("hr_admin_wa", session.hrAdminWa)
            .apply()
    }

    fun getSession(): EmployeeSession? {
        val token = prefs.getString("access_token", null) ?: return null
        return EmployeeSession(
            accessToken = token,
            employeeId = prefs.getString("employee_id", "") ?: "",
            nip = prefs.getString("nip", "") ?: "",
            fullName = prefs.getString("full_name", "") ?: "",
            divisionName = prefs.getString("division_name", "-") ?: "-",
            deviceIdHash = prefs.getString("device_id_hash", "") ?: "",
            companyName = prefs.getString("company_name", "MyTeam") ?: "MyTeam",
            officeLat = prefs.getString("office_lat", "-8.670458")?.toDoubleOrNull() ?: -8.670458,
            officeLng = prefs.getString("office_lng", "115.212629")?.toDoubleOrNull() ?: 115.212629,
            geofenceRadiusM = prefs.getInt("geofence_radius_m", 50),
            hrAdminWa = prefs.getString("hr_admin_wa", "628113800002") ?: "628113800002"
        )
    }

    fun clearSession() {
        prefs.edit().clear().apply()
    }
}
