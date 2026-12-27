package expo.modules.bankalerts

/** The Android side of [TaskQueue]. */
internal interface TaskHost<T> {
  /** Whether a task started now would reach JS. */
  fun isReady(): Boolean

  /** Report back with [TaskQueue.onReady] or [TaskQueue.onStartupTimeout]. */
  fun startWaiting()

  /** Starts React Native, or joins a start in progress. */
  fun startReact()
  fun stopWaiting()

  /** Returns the id that will be passed to [TaskQueue.onFinished]. */
  fun run(task: T): Int
  fun stop()
}

/**
 * Holds tasks until React Native can run them, and stops the service only when
 * none is waiting or running. Not thread safe: use it from the main thread.
 */
internal class TaskQueue<T>(private val host: TaskHost<T>) {
  private val waiting = mutableListOf<T>()
  private val running = mutableSetOf<Int>()

  fun submit(task: T) {
    if (waiting.isEmpty() && host.isReady()) {
      running.add(host.run(task))
      return
    }
    waiting.add(task)
    if (waiting.size == 1) host.startWaiting()
    // For every alert: the start that the first one asked for may have failed.
    host.startReact()
  }

  fun onReady() {
    // If the instance is already gone again, keep waiting for the next one.
    if (waiting.isEmpty() || !host.isReady()) return
    host.stopWaiting()
    val tasks = waiting.toList()
    waiting.clear()
    tasks.forEach { running.add(host.run(it)) }
  }

  /** React Native did not start: drop the tasks so nothing stays alive for them. */
  fun onStartupTimeout() {
    host.stopWaiting()
    waiting.clear()
    stopIfIdle()
  }

  /** Also called for tasks of other services, which are ignored. */
  fun onFinished(taskId: Int) {
    if (running.remove(taskId)) stopIfIdle()
  }

  fun stopIfIdle() {
    if (waiting.isEmpty() && running.isEmpty()) host.stop()
  }
}
