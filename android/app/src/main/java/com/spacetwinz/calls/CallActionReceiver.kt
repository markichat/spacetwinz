package com.spacetwinz.calls

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** "Decline" on the call notification. */
class CallActionReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) { CallNotifier.cancel(ctx) }
}
