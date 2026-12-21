package expo.modules.bankalerts

import android.content.Context
import android.content.SharedPreferences
import java.io.File
import java.io.IOException

/** [LocalStore] on private SharedPreferences. */
internal class PrivateStore private constructor(private val prefs: SharedPreferences) : LocalStore {
  override fun read(key: String): String? = prefs.getString(key, null)

  // commit, not apply: a watermark lost with the process would repeat alerts.
  override fun write(values: Map<String, String>): Boolean =
    prefs.edit().apply { values.forEach { (key, value) -> putString(key, value) } }.commit()

  companion object {
    private const val NAME = "expo.modules.bankalerts"

    @Volatile
    private var shared: ChannelSettings? = null

    /** One instance per process, because its lock is what serializes the writes. */
    fun settings(context: Context): ChannelSettings = shared ?: synchronized(this) {
      shared ?: ChannelSettings(open(context.applicationContext)).also { shared = it }
    }

    // Android backups include SharedPreferences. State restored on a fresh
    // install (channel on, old watermark, salt) is dropped: the marker lives in
    // a folder that is never backed up, so it is missing only then.
    private fun open(context: Context): PrivateStore {
      val prefs = context.getSharedPreferences(NAME, Context.MODE_PRIVATE)
      val marker = File(context.noBackupFilesDir, NAME)
      if (!marker.exists() && prefs.edit().clear().commit()) {
        try {
          marker.createNewFile()
        } catch (_: IOException) {
          // The next process clears again: the channel stays off, never wrongly on.
        }
      }
      return PrivateStore(prefs)
    }
  }
}
