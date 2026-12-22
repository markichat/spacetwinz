package com.spacetwinz.calls

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/** Receives the "visitor is calling" push from the SpaceTwinz ringing server, even when the app is closed. */
class CallMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        getSharedPreferences(Config.PREFS, MODE_PRIVATE).edit().putString(Config.KEY_TOKEN, token).apply()
    }
    override fun onMessageReceived(message: RemoteMessage) {
        val d = message.data
        if (d["type"] == "msg") { MessageNotifier.show(this, d["title"] ?: "New message", d["body"] ?: "", d["convo"] ?: ""); return }
        if (d["type"] != "call") return
        CallNotifier.show(this, d["kind"] ?: "video", d["space"] ?: "")
    }
}
