package com.spacetwinz.calls

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person

/** Shows an incoming call the way phone calls look: full screen on the lock screen, ringtone, Accept / Decline. */
object CallNotifier {
    fun ensureChannel(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(Config.CHANNEL_CALLS) != null) return
        val ch = NotificationChannel(Config.CHANNEL_CALLS, "Incoming calls", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Visitors calling from your virtual tours"
            setSound(
                RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
                AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
            )
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 800, 400, 800, 400, 800, 400, 800)
            lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
        }
        nm.createNotificationChannel(ch)
    }

    fun show(ctx: Context, kind: String, space: String) {
        ensureChannel(ctx)
        val what = if (kind == "voice") "Voice call" else "Video call"
        val where = if (space.isNotBlank()) "From your tour of $space" else "From your virtual tour"
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

        val screen = Intent(ctx, IncomingCallActivity::class.java)
            .putExtra("kind", kind).putExtra("space", space)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
        val fullScreen = PendingIntent.getActivity(ctx, 1, screen, flags)
        val answer = PendingIntent.getActivity(ctx, 2,
            Intent(ctx, MainActivity::class.java).putExtra("answer", true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP), flags)
        val decline = PendingIntent.getBroadcast(ctx, 3, Intent(ctx, CallActionReceiver::class.java).setAction("decline"), flags)

        val caller = Person.Builder().setName("Visitor · $what").setImportant(true).build()
        val n = NotificationCompat.Builder(ctx, Config.CHANNEL_CALLS)
            .setSmallIcon(R.drawable.ic_call)
            .setContentTitle("$what from a visitor")
            .setContentText(where)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(true)
            .setTimeoutAfter(60_000)
            .setFullScreenIntent(fullScreen, true)
            .setContentIntent(fullScreen)
            .setStyle(NotificationCompat.CallStyle.forIncomingCall(caller, decline, answer))
            .build()
        try { NotificationManagerCompat.from(ctx).notify(Config.CALL_NOTIFICATION_ID, n) } catch (_: SecurityException) { }
    }

    fun cancel(ctx: Context) = NotificationManagerCompat.from(ctx).cancel(Config.CALL_NOTIFICATION_ID)
}
