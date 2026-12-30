package com.myteam.cam.ui

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Cameraswitch
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.myteam.cam.camera.WatermarkMetadata
import com.myteam.cam.camera.WatermarkProcessor
import com.myteam.cam.data.EmployeeSession
import com.myteam.cam.data.local.MyTeamDatabase
import com.myteam.cam.data.local.PendingAttendanceEntity
import com.myteam.cam.data.network.MyTeamApiClient
import com.myteam.cam.location.AntiFraudLocationManager
import com.myteam.cam.location.GpsSnapshot
import com.myteam.cam.sync.SyncScheduler
import com.myteam.cam.time.ServerTimeSync
import com.myteam.cam.ui.theme.MyTeamColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale
import java.util.UUID

/**
 * Live CameraX Attendance Screen.
 * - Strictly live camera only (no gallery / picker intents).
 * - Hard-blocks shutter if Mock Location is detected or GPS accuracy > 50m or server time unsynced.
 * - Single-hand bottom dock with >= 48dp touch targets.
 */
@Composable
fun CameraAttendanceScreen(
    session: EmployeeSession,
    apiClient: MyTeamApiClient,
    serverTimeSync: ServerTimeSync
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()

    var hasPermissions by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED &&
                ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        )
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { granted ->
        hasPermissions = granted[Manifest.permission.CAMERA] == true &&
            granted[Manifest.permission.ACCESS_FINE_LOCATION] == true
    }

    LaunchedEffect(Unit) {
        if (!hasPermissions) {
            permissionLauncher.launch(
                arrayOf(
                    Manifest.permission.CAMERA,
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                )
            )
        }
    }

    var clockType by remember { mutableStateOf("IN") }
    var useFrontCamera by remember { mutableStateOf(true) }
    var gpsSnapshot by remember { mutableStateOf(GpsSnapshot()) }
    var serverClockText by remember { mutableStateOf("Sinkronisasi jam server...") }
    var statusBanner by remember { mutableStateOf<String?>(null) }
    var isCapturing by remember { mutableStateOf(false) }

    // Sync authoritative server time on entry and tick display using monotonic elapsedRealtime
    LaunchedEffect(Unit) {
        try {
            val serverRes = apiClient.fetchServerTime()
            serverTimeSync.updateFromServerEpoch(serverRes.epochMs)
        } catch (_: Exception) {
            statusBanner = "Mode offline: menunggu sinkronisasi jam server pertama."
        }
        while (true) {
            serverClockText = serverTimeSync.formatWitaDisplay()
            delay(1000L)
        }
    }

    // Observe high-accuracy FusedLocation with Mock GPS detection
    LaunchedEffect(hasPermissions, session.officeLat, session.officeLng) {
        if (!hasPermissions) return@LaunchedEffect
        val locationManager = AntiFraudLocationManager(context)
        locationManager.observeLocation(
            officeLat = session.officeLat,
            officeLng = session.officeLng,
            geofenceRadiusM = session.geofenceRadiusM
        ).collect { snap ->
            gpsSnapshot = snap
        }
    }

    if (!hasPermissions) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = "Izin Kamera & GPS Presisi Diperlukan",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "MyTeam Cam hanya menggunakan kamera langsung (tanpa galeri) dan lokasi akurat untuk validasi absensi.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(16.dp))
            Button(
                onClick = {
                    permissionLauncher.launch(
                        arrayOf(
                            Manifest.permission.CAMERA,
                            Manifest.permission.ACCESS_FINE_LOCATION
                        )
                    )
                },
                modifier = Modifier.height(48.dp)
            ) {
                Text("Berikan Izin")
            }
        }
        return
    }

    val previewView = remember { PreviewView(context) }
    val imageCapture = remember {
        ImageCapture.Builder()
            .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
            .build()
    }

    DisposableEffect(useFrontCamera) {
        val cameraProviderFuture = ProcessCameraProvider.getInstance(context)
        val executor = ContextCompat.getMainExecutor(context)
        cameraProviderFuture.addListener({
            val cameraProvider = cameraProviderFuture.get()
            val preview = Preview.Builder().build().also {
                it.surfaceProvider = previewView.surfaceProvider
            }
            val selector = if (useFrontCamera) {
                CameraSelector.DEFAULT_FRONT_CAMERA
            } else {
                CameraSelector.DEFAULT_BACK_CAMERA
            }
            try {
                cameraProvider.unbindAll()
                cameraProvider.bindToLifecycle(lifecycleOwner, selector, preview, imageCapture)
            } catch (_: Exception) {
                statusBanner = "Kamera tidak dapat diinisialisasi."
            }
        }, executor)

        onDispose {
            runCatching { cameraProviderFuture.get().unbindAll() }
        }
    }

    val shutterAllowed = gpsSnapshot.isValidForCapture && serverTimeSync.isSynced() && !isCapturing

    val gpsBadgeColor = when {
        gpsSnapshot.isMockLocation -> MyTeamColors.Rose
        !gpsSnapshot.hasFix -> MyTeamColors.Amber
        (gpsSnapshot.accuracyMeters ?: 999f) > 50f -> MyTeamColors.Rose
        gpsSnapshot.isWeakSignal -> MyTeamColors.Amber
        else -> MyTeamColors.Emerald
    }

    val gpsStatusText = when {
        gpsSnapshot.isMockLocation -> "MOCK GPS / FAKE GPS TERDETEKSI — SHUTTER DIBLOKIR"
        !gpsSnapshot.hasFix -> "Mencari kunci GPS presisi tinggi..."
        (gpsSnapshot.accuracyMeters ?: 999f) > 50f ->
            "Akurasi GPS %.0fm (> 50m) — Tunggu sinyal lebih baik".format(Locale.US, gpsSnapshot.accuracyMeters)
        else ->
            "GPS Valid ±%.1fm • Jarak %.1fm dari kantor".format(
                Locale.US,
                gpsSnapshot.accuracyMeters ?: 0f,
                gpsSnapshot.distanceFromOfficeM ?: 0.0
            )
    }

    Box(modifier = Modifier.fillMaxSize()) {
        // Live CameraX Preview
        AndroidView(
            factory = { previewView },
            modifier = Modifier.fillMaxSize()
        )

        // Top HUD: Authoritative Server Clock + Anti-Fraud GPS Status
        Column(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Surface(
                color = Color(0xD90B1120),
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, gpsBadgeColor)
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${session.fullName} (${session.nip})",
                            color = Color.White,
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = serverClockText,
                            color = MyTeamColors.Emerald,
                            style = MaterialTheme.typography.labelSmall,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (gpsSnapshot.isMockLocation) {
                            Icon(
                                imageVector = Icons.Default.Warning,
                                contentDescription = "Peringatan Mock GPS",
                                tint = MyTeamColors.Rose,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.size(6.dp))
                        }
                        Text(
                            text = gpsStatusText,
                            color = gpsBadgeColor,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }

            if (statusBanner != null) {
                Surface(
                    color = Color(0xE60F172A),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text(
                        text = statusBanner.orEmpty(),
                        color = Color.White,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    )
                }
            }
        }

        // Single-hand bottom dock (>= 48dp targets)
        Surface(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth(),
            color = Color(0xEB0B1120),
            shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                // Mode selector: CLOCK IN / CLOCK OUT
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    listOf("IN" to "CLOCK IN", "OUT" to "CLOCK OUT").forEach { (code, label) ->
                        val selected = clockType == code
                        val activeColor = if (code == "IN") MyTeamColors.Emerald else MyTeamColors.Sky
                        Button(
                            onClick = { clockType = code },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (selected) activeColor else Color(0xFF1E293B),
                                contentColor = Color.White
                            ),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                        ) {
                            Text(label, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                // Shutter + Switch Camera row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Spacer(modifier = Modifier.size(48.dp))

                    Button(
                        onClick = {
                            if (!shutterAllowed) return@Button
                            isCapturing = true
                            statusBanner = "Memproses watermark burn-in & kompresi WebP..."
                            val executor = ContextCompat.getMainExecutor(context)
                            imageCapture.takePicture(
                                executor,
                                object : ImageCapture.OnImageCapturedCallback() {
                                    override fun onCaptureSuccess(image: ImageProxy) {
                                        val bitmap = imageProxyToBitmap(image)
                                        image.close()
                                        scope.launch {
                                            try {
                                                val idempKey = UUID.randomUUID().toString()
                                                val witaDisplay = serverTimeSync.formatWitaDisplay()
                                                val processed = withContext(Dispatchers.Default) {
                                                    WatermarkProcessor.burnWatermarkAndCompressWebp(
                                                        context = context,
                                                        source = bitmap,
                                                        meta = WatermarkMetadata(
                                                            clockType = clockType,
                                                            employeeName = session.fullName,
                                                            nip = session.nip,
                                                            divisionName = session.divisionName,
                                                            serverTimeWita = witaDisplay,
                                                            latitude = gpsSnapshot.latitude,
                                                            longitude = gpsSnapshot.longitude,
                                                            addressText = gpsSnapshot.addressText,
                                                            distanceFromOfficeM = gpsSnapshot.distanceFromOfficeM ?: 0.0,
                                                            deviceIdHash = session.deviceIdHash
                                                        ),
                                                        idempotencyKey = idempKey
                                                    )
                                                }
                                                bitmap.recycle()

                                                val entity = PendingAttendanceEntity(
                                                    idempotencyKey = idempKey,
                                                    clockType = clockType,
                                                    photoPath = processed.cacheFile.absolutePath,
                                                    photoHash = processed.photoHash,
                                                    latitude = gpsSnapshot.latitude,
                                                    longitude = gpsSnapshot.longitude,
                                                    gpsAccuracyM = gpsSnapshot.accuracyMeters ?: 50f,
                                                    addressText = gpsSnapshot.addressText,
                                                    deviceIdHash = session.deviceIdHash,
                                                    isMockLocation = gpsSnapshot.isMockLocation,
                                                    serverTimeWitaDisplay = witaDisplay
                                                )

                                                // Always persist to Room first, then dispatch idempotent WorkManager sync
                                                withContext(Dispatchers.IO) {
                                                    MyTeamDatabase.getInstance(context)
                                                        .pendingAttendanceDao()
                                                        .enqueue(entity)
                                                }
                                                SyncScheduler.enqueueImmediateSync(context)
                                                statusBanner = "Bukti WebP (${processed.sizeBytes / 1024} KB) masuk antrean sinkronisasi otomatis."
                                            } catch (e: Exception) {
                                                statusBanner = "Gagal memproses foto: ${e.message}"
                                            } finally {
                                                isCapturing = false
                                            }
                                        }
                                    }

                                    override fun onError(exception: ImageCaptureException) {
                                        isCapturing = false
                                        statusBanner = "Gagal mengambil gambar: ${exception.message}"
                                    }
                                }
                            )
                        },
                        enabled = shutterAllowed,
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (shutterAllowed) MyTeamColors.Emerald else Color(0xFF334155),
                            contentColor = Color.White
                        ),
                        modifier = Modifier.size(72.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.CameraAlt,
                            contentDescription = "Ambil Foto Absensi",
                            modifier = Modifier.size(30.dp)
                        )
                    }

                    IconButton(
                        onClick = { useFrontCamera = !useFrontCamera },
                        modifier = Modifier
                            .size(48.dp)
                            .background(Color(0xFF1E293B), CircleShape)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Cameraswitch,
                            contentDescription = "Ganti Kamera",
                            tint = Color.White
                        )
                    }
                }
            }
        }
    }
}

private fun imageProxyToBitmap(image: ImageProxy): Bitmap {
    val buffer = image.planes[0].buffer
    val bytes = ByteArray(buffer.remaining())
    buffer.get(bytes)
    val raw = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
    val rotation = image.imageInfo.rotationDegrees
    if (rotation == 0) return raw
    val matrix = Matrix().apply { postRotate(rotation.toFloat()) }
    val rotated = Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, matrix, true)
    raw.recycle()
    return rotated
}
