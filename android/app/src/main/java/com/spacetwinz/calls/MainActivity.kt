package com.spacetwinz.calls

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessaging

/** The SpaceTwinz Calls owner app (the same app as the website), plus native full-screen call ringing. */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private var pendingWebPermission: PermissionRequest? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        CallNotifier.ensureChannel(this)
        web = WebView(this)
        setContentView(web)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
        }
        web.addJavascriptInterface(Bridge(), "SpaceTwinzNative")
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, req: android.webkit.WebResourceRequest): Boolean {
                val u = req.url
                if (u.toString().startsWith(Config.APP_URL)) return false
                startActivity(Intent(Intent.ACTION_VIEW, u)); return true // tel:, wa.me, other sites open outside
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val needed = mutableListOf<String>()
                    if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) needed += Manifest.permission.CAMERA
                    if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) needed += Manifest.permission.RECORD_AUDIO
                    val missing = needed.filter { ContextCompat.checkSelfPermission(this@MainActivity, it) != PackageManager.PERMISSION_GRANTED }
                    if (missing.isEmpty()) request.grant(request.resources)
                    else { pendingWebPermission = request; ActivityCompat.requestPermissions(this@MainActivity, missing.toTypedArray(), 2) }
                }
            }
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else finish() }
        })
        askForCallPermissions()
        FirebaseMessaging.getInstance().token.addOnSuccessListener { t ->
            getSharedPreferences(Config.PREFS, MODE_PRIVATE).edit().putString(Config.KEY_TOKEN, t).apply()
        }
        load(intent)
    }

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); load(intent) }

    private fun load(i: Intent?) {
        val answer = i?.getBooleanExtra("answer", false) == true
        if (answer) CallNotifier.cancel(this)
        val convo = i?.getStringExtra("convo")?.takeIf { Regex("^[a-z0-9]{16,40}$").matches(it) }
        web.loadUrl(Config.APP_URL + when { answer -> "?answer=1"; convo != null -> "?convo=$convo"; else -> "" })
    }

    private fun askForCallPermissions() {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        if (Build.VERSION.SDK_INT >= 34) {
            val nm = getSystemService(NotificationManager::class.java)
            if (!nm.canUseFullScreenIntent()) {
                Toast.makeText(this, "Turn on full-screen calls for SpaceTwinz Calls", Toast.LENGTH_LONG).show()
                try { startActivity(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:$packageName"))) } catch (_: Exception) { }
            }
        }
    }

    override fun onRequestPermissionsResult(code: Int, perms: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(code, perms, results)
        if (code == 2) pendingWebPermission?.let { req ->
            if (results.all { it == PackageManager.PERMISSION_GRANTED }) req.grant(req.resources) else req.deny()
            pendingWebPermission = null
        }
    }

    /** Lets the owner app (web page) register this phone with the ringing server. */
    inner class Bridge {
        @JavascriptInterface fun isNative(): Boolean = true
        @JavascriptInterface fun fcmToken(): String =
            getSharedPreferences(Config.PREFS, MODE_PRIVATE).getString(Config.KEY_TOKEN, "") ?: ""
        @JavascriptInterface fun platform(): String = "android"
    }
}
