package expo.modules.bankalerts

/**
 * Like SharedPreferences: a failed write still changes what this process reads,
 * but not the disk. Survives across [ChannelSettings] instances; [reopened] is
 * what a new process would read.
 */
internal class FakeStore(private val disk: MutableMap<String, String> = mutableMapOf()) : LocalStore {
  private val memory = disk.toMutableMap()
  var failWrites = false
  var writes = 0
    private set

  override fun read(key: String): String? = memory[key]

  override fun write(values: Map<String, String>): Boolean {
    writes++
    memory.putAll(values)
    if (failWrites) return false
    disk.clear()
    disk.putAll(memory)
    return true
  }

  fun reopened() = FakeStore(disk)
}
