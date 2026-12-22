package expo.modules.bankalerts

import java.security.SecureRandom

/**
 * Private persistent strings. [write] is atomic and returns whether it reached
 * the disk; when it did not, [read] still returns the new values.
 */
internal interface LocalStore {
  fun read(key: String): String?
  fun write(values: Map<String, String>): Boolean
}

/**
 * Which channels are on, the salt, the chosen banks with the date each one was
 * chosen, and one watermark per channel: the newest post time already handed to
 * the task. After a restart only newer notifications are read, so nothing is
 * processed twice.
 *
 * The JS thread and the listener share it, so every read-modify-write is locked.
 */
internal class ChannelSettings(
  private val store: LocalStore,
  private val now: () -> Long = System::currentTimeMillis
) {
  @Synchronized
  fun isEnabled(channel: BankAlertChannel): Boolean = store.read(enabledKey(channel)) == "true"

  /**
   * Turning a channel on moves its watermark to now, in the same write, so
   * alerts from before the activation are never read. If it was already on
   * nothing changes: moving the watermark would lose alerts not read yet.
   *
   * Turning it off always writes: after a failed write it is off in memory, but
   * the disk still says on and the next process would capture again.
   */
  @Synchronized
  fun setEnabled(channel: BankAlertChannel, enabled: Boolean) {
    if (enabled && isEnabled(channel)) return
    val values = mutableMapOf(enabledKey(channel) to enabled.toString())
    if (enabled) values[watermarkKey(channel)] = now().toString()
    if (store.write(values)) return
    // The caller is told it failed, so the channel must not capture meanwhile.
    if (enabled) store.write(mapOf(enabledKey(channel) to "false"))
    error("Could not store the channel state")
  }

  // A missing watermark reads as "now": nothing older can be trusted as new.
  @Synchronized
  fun watermark(channel: BankAlertChannel): Long =
    store.read(watermarkKey(channel))?.toLongOrNull() ?: now()

  /** Never goes back: live notifications can arrive out of post time order. */
  @Synchronized
  fun advanceWatermark(channel: BankAlertChannel, postTime: Long) {
    val current = store.read(watermarkKey(channel))?.toLongOrNull()
    if (current != null && postTime <= current) return
    store.write(mapOf(watermarkKey(channel) to postTime.toString()))
  }

  @Synchronized
  fun salt(): String = store.read(SALT_KEY) ?: newSalt().also { store.write(mapOf(SALT_KEY to it)) }

  @Synchronized
  fun pushSources(): Set<String> = storedSources().keys

  /** When the bank was chosen, or null if it is not. Older notices are not its to read. */
  @Synchronized
  fun pushSourceSince(packageName: String): Long? = storedSources()[packageName]

  /**
   * Replaces the choice. A bank that stays keeps its date; a new one gets now, so
   * what it posted before is never read. It always writes, so that retrying after
   * a failure reaches the disk.
   */
  @Synchronized
  fun setPushSources(packages: Set<String>) {
    require(BANK_PACKAGES.containsAll(packages)) { "Unknown bank package" }
    val previous = storedSources()
    val time = now()
    if (writeSources(packages.associateWith { previous[it] ?: time })) return
    // As with the channels: the removals stand for this process, the additions do not.
    writeSources(previous.filterKeys { it in packages })
    error("Could not store the chosen banks")
  }

  // "package:since" pairs in one value, so a choice never lands without its date.
  private fun storedSources(): Map<String, Long> =
    store.read(SOURCES_KEY).orEmpty().split(',').mapNotNull { entry ->
      val packageName = entry.substringBefore(':')
      val since = entry.substringAfter(':', "").toLongOrNull()
      if (packageName in BANK_PACKAGES && since != null) packageName to since else null
    }.toMap()

  private fun writeSources(sources: Map<String, Long>): Boolean = store.write(
    mapOf(SOURCES_KEY to sources.entries.joinToString(",") { "${it.key}:${it.value}" })
  )

  private fun newSalt(): String {
    val bytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
    return bytes.joinToString("") { "%02x".format(it) }
  }

  private fun enabledKey(channel: BankAlertChannel) = "${channel.value}.enabled"
  private fun watermarkKey(channel: BankAlertChannel) = "${channel.value}.watermark"

  private companion object {
    const val SALT_KEY = "salt"
    const val SOURCES_KEY = "push.sources"
  }
}
