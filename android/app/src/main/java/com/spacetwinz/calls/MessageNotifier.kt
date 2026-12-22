package com.spacetwinz.calls

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/** A visitor texted or sent a booking request from the tour: a normal message notification that opens the conversation. */
object MessageNotifier {
    private fun ensureChannel(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(Config.CHANNEL_MESSAGES) != null) return
        nm.createNotificationChannel(NotificationChannel(Config.CHANNEL_MESSAGES, "Messages and bookings", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Texts and booking requests from visitors in your virtual tours"
            enableVibration(true)
        })
    }

    fun show(ctx: Context, title: String, body: String, convo: String) {
        ensureChannel(ctx)
        val open = PendingIntent.getActivity(ctx, convo.hashCode(),
            Intent(ctx, MainActivity::class.java).putExtra("convo", convo)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = NotificationCompat.Builder(ctx, Config.CHANNEL_MESSAGES)
            .setSmallIcon(R.drawable.ic_call)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(open)
            .build()
        try { NotificationManagerCompat.from(ctx).notify(5000 + (convo.hashCode() and 0xfff), n) } catch (_: SecurityException) { }
    }
}
