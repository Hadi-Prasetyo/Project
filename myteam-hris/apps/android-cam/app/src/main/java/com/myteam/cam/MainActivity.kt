package com.myteam.cam

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import com.myteam.cam.data.SessionStore
import com.myteam.cam.data.network.MyTeamApiClient
import com.myteam.cam.time.ServerTimeSync
import com.myteam.cam.ui.CameraAttendanceScreen
import com.myteam.cam.ui.HistoryScreen
import com.myteam.cam.ui.LoginScreen
import com.myteam.cam.ui.theme.MyTeamTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val sessionStore = SessionStore(applicationContext)
        val apiClient = MyTeamApiClient()
        val serverTimeSync = ServerTimeSync()

        setContent {
            var darkTheme by remember { mutableStateOf(false) }
            MyTeamTheme(darkTheme = darkTheme) {
                MyTeamCamRoot(
                    sessionStore = sessionStore,
                    apiClient = apiClient,
                    serverTimeSync = serverTimeSync,
                    darkTheme = darkTheme,
                    onToggleTheme = { darkTheme = !darkTheme }
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MyTeamCamRoot(
    sessionStore: SessionStore,
    apiClient: MyTeamApiClient,
    serverTimeSync: ServerTimeSync,
    darkTheme: Boolean,
    onToggleTheme: () -> Unit
) {
    var session by remember { mutableStateOf(sessionStore.getSession()) }
    var selectedTab by remember { mutableIntStateOf(0) }

    val currentSession = session
    if (currentSession == null) {
        LoginScreen(
            apiClient = apiClient,
            onLoginSuccess = { loggedIn ->
                sessionStore.saveSession(loggedIn)
                session = loggedIn
            }
        )
        return
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = "MyTeam Cam",
                        fontWeight = FontWeight.Bold
                    )
                },
                actions = {
                    IconButton(onClick = onToggleTheme) {
                        Icon(
                            imageVector = if (darkTheme) Icons.Default.LightMode else Icons.Default.DarkMode,
                            contentDescription = "Ganti Tema"
                        )
                    }
                    IconButton(
                        onClick = {
                            sessionStore.clearSession()
                            session = null
                        }
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.Logout,
                            contentDescription = "Keluar"
                        )
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    icon = { Icon(Icons.Default.CameraAlt, contentDescription = "Kamera") },
                    label = { Text("Kamera") }
                )
                NavigationBarItem(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    icon = { Icon(Icons.Default.History, contentDescription = "Riwayat") },
                    label = { Text("Riwayat") }
                )
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            if (selectedTab == 0) {
                CameraAttendanceScreen(
                    session = currentSession,
                    apiClient = apiClient,
                    serverTimeSync = serverTimeSync
                )
            } else {
                HistoryScreen(
                    session = currentSession,
                    apiClient = apiClient
                )
            }
        }
    }
}
