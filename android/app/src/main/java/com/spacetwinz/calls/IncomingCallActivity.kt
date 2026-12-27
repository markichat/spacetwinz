package com.spacetwinz.calls

import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.res.ResourcesCompat

/** The full-screen incoming call screen shown over the lock screen. */
class IncomingCallActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val kind = intent.getStringExtra("kind") ?: "video"
        val space = intent.getStringExtra("space") ?: ""
        val dp = resources.displayMetrics.density

        val outfit = ResourcesCompat.getFont(this, R.font.outfit_bold)
        fun round(color: Int) = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(color) }
        fun label(text: String, size: Float, color: Int) = TextView(this).apply {
            this.text = text; textSize = size; setTextColor(color); gravity = Gravity.CENTER; typeface = outfit
        }
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#00372D")); setPadding((24 * dp).toInt(), 0, (24 * dp).toInt(), 0)
        }
        root.addView(label("SPACETWINZ", 13f, Color.parseColor("#76F7D6")))
        root.addView(label(if (kind == "voice") "📞" else "📹", 64f, Color.WHITE).apply { setPadding(0, (24 * dp).toInt(), 0, (12 * dp).toInt()) })
        root.addView(label(if (kind == "voice") "Voice call from a visitor" else "Video call from a visitor", 26f, Color.WHITE))
        root.addView(label(if (space.isNotBlank()) "From your tour of $space" else "From your virtual tour", 16f, Color.parseColor("#D5F3EA")).apply { setPadding(0, (8 * dp).toInt(), 0, (64 * dp).toInt()) })

        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        fun action(text: String, color: Int, onTap: () -> Unit) = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            val b = Button(this@IncomingCallActivity).apply {
                this.text = if (text == "Accept") "✓" else "✕"; textSize = 30f; setTextColor(Color.parseColor("#002E28"))
                background = round(color); setOnClickListener { onTap() }
                contentDescription = text
            }
            addView(b, LinearLayout.LayoutParams((84 * dp).toInt(), (84 * dp).toInt()))
            addView(label(text, 15f, Color.WHITE).apply { setPadding(0, (8 * dp).toInt(), 0, 0) })
            setPadding((28 * dp).toInt(), 0, (28 * dp).toInt(), 0)
        }
        row.addView(action("Decline", Color.parseColor("#FF8D68")) { CallNotifier.cancel(this); finish() })
        row.addView(action("Accept", Color.parseColor("#76F7D6")) {
            CallNotifier.cancel(this)
            startActivity(Intent(this, MainActivity::class.java).putExtra("answer", true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP))
            finish()
        })
        root.addView(row)
        setContentView(root)
    }
}
