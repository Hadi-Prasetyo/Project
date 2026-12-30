package com.myteam.cam.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.myteam.cam.data.EmployeeSession
import com.myteam.cam.data.local.MyTeamDatabase
import com.myteam.cam.data.network.MyTeamApiClient
import com.myteam.cam.data.network.TodayAttendanceResponse
import com.myteam.cam.sync.SyncScheduler
import com.myteam.cam.ui.theme.MyTeamColors
import kotlinx.coroutines.launch
import java.net.URLEncoder

/**
 * Strictly Read-Only History Tab:
 * - Displays pending offline queue items with Amber "Menunggu Sinyal" badge (no edit/delete buttons).
 * - Displays synced server attendance logs for today.
 * - NO leave/sick submission form; provides direct WhatsApp button to contact Admin HR for manual override.
 */
@Composable
fun HistoryScreen(
    session: EmployeeSession,
    apiClient: MyTeamApiClient
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val pendingFlow = remember {
        MyTeamDatabase.getInstance(context).pendingAttendanceDao().observeAll()
    }
    val pendingItems by pendingFlow.collectAsState(initial = emptyList())

    var todayData by remember { mutableStateOf<TodayAttendanceResponse?>(null) }
    var fetchError by remember { mutableStateOf<String?>(null) }

    fun refreshToday() {
        scope.launch {
            fetchError = null
            try {
                todayData = apiClient.fetchTodayAttendance(session.accessToken)
            } catch (e: Exception) {
                fetchError = e.message ?: "Tidak dapat memuat riwayat server (mode offline)."
            }
        }
    }

    LaunchedEffect(Unit) {
        refreshToday()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(
                    text = "Riwayat Absensi Hari Ini",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = todayData?.shiftLabel ?: "Read-Only • Terverifikasi Server",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            IconButton(
                onClick = {
                    SyncScheduler.enqueueImmediateSync(context)
                    refreshToday()
                }
            ) {
                Icon(imageVector = Icons.Default.Refresh, contentDescription = "Muat Ulang")
            }
        }

        // Manual override badge from Admin HR (if any)
        val overrideStatus = todayData?.overrideStatus
        if (overrideStatus != null) {
            Surface(
                color = MyTeamColors.Sky.copy(alpha = 0.14f),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, MyTeamColors.Sky),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Text(
                        text = "Status Override Admin HR: $overrideStatus",
                        color = MyTeamColors.Sky,
                        fontWeight = FontWeight.Bold,
                        style = MaterialTheme.typography.labelLarge
                    )
                    if (!todayData?.overrideNote.isNullOrBlank()) {
                        Text(
                            text = todayData?.overrideNote.orEmpty(),
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }
        }

        // WhatsApp Admin HR Button (replaces in-app leave/sick form)
        Button(
            onClick = {
                val waPhone = todayData?.hrAdminWa ?: session.hrAdminWa
                val msg = URLEncoder.encode(
                    "Halo Admin HR, saya ${session.fullName} (${session.nip}) ingin konfirmasi jadwal/izin/sakit hari ini.",
                    "UTF-8"
                )
                val uri = Uri.parse("https://wa.me/$waPhone?text=$msg")
                context.startActivity(Intent(Intent.ACTION_VIEW, uri))
            },
            shape = RoundedCornerShape(12.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = MyTeamColors.Emerald,
                contentColor = Color.White
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
        ) {
            Icon(imageVector = Icons.AutoMirrored.Filled.Chat, contentDescription = null)
            Spacer(modifier = Modifier.padding(horizontal = 4.dp))
            Text("Hubungi Admin HR via WhatsApp", fontWeight = FontWeight.SemiBold)
        }

        if (fetchError != null) {
            Text(
                text = fetchError.orEmpty(),
                color = MyTeamColors.Amber,
                style = MaterialTheme.typography.bodySmall
            )
        }

        LazyColumn(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Pending offline queue items (Amber "Menunggu Sinyal", Read-Only)
            items(pendingItems, key = { it.idempotencyKey }) { pending ->
                Card(
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MyTeamColors.Amber)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "CLOCK ${pending.clockType}",
                                fontWeight = FontWeight.Bold
                            )
                            Surface(
                                color = MyTeamColors.Amber.copy(alpha = 0.16f),
                                shape = RoundedCornerShape(20.dp)
                            ) {
                                Text(
                                    text = "Menunggu Sinyal",
                                    color = MyTeamColors.Amber,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                )
                            }
                        }
                        Text(
                            text = pending.serverTimeWitaDisplay,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = pending.addressText,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            // Synced server logs (Read-Only)
            val syncedLogs = todayData?.logs.orEmpty()
            items(syncedLogs, key = { it.id }) { log ->
                val badgeColor = when (log.attendanceStatus) {
                    "ON_TIME" -> MyTeamColors.Emerald
                    "LATE", "EARLY_OUT" -> MyTeamColors.Rose
                    else -> MyTeamColors.Sky
                }
                Card(
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "CLOCK ${log.clockType}",
                                fontWeight = FontWeight.Bold
                            )
                            Surface(
                                color = badgeColor.copy(alpha = 0.16f),
                                shape = RoundedCornerShape(20.dp)
                            ) {
                                Text(
                                    text = log.attendanceStatus,
                                    color = badgeColor,
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                )
                            }
                        }
                        Text(
                            text = "Waktu Server: ${log.serverCapturedAt}",
                            style = MaterialTheme.typography.bodySmall
                        )
                        Text(
                            text = "Jarak Haversine: %.1f m • Terlambat: %d mnt".format(
                                log.distanceFromOfficeM,
                                log.lateMinutes
                            ),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}
