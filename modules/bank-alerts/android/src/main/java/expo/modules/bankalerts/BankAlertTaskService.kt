package expo.modules.bankalerts

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext

/**
 * Runs the JS task with each alert, starting React Native if it is not loaded.
 *
 * The base class starts a task as soon as a React context exists, but during
 * startup the context exists before the instance and React Native then drops
 * the task. It also stops the service when the running tasks end, even if
 * others are still waiting. So only its wake lock and cleanup are used here.
 */
class BankAlertTaskService : HeadlessJsTaskService() {
  private val handler = Handler(Looper.getMainLooper())
  private var lastStartId = 0

  private val host = object : TaskHost<HeadlessJsTaskConfig>, ReactInstanceEventListener {
    private val onTimeout = Runnable { queue.onStartupTimeout() }

    override fun isReady() = reactContext?.hasActiveReactInstance() == true

    // Commands and onReactContextInitialized both run on the main thread, and
    // the instance is set before the callback is posted. So if isReady() was
    // false, the callback has not run yet and cannot be missed.
    override fun startWaiting() {
      handler.postDelayed(onTimeout, STARTUP_TIMEOUT_MS)
      checkNotNull(reactHost).addReactInstanceEventListener(this)
    }

    override fun startReact() {
      checkNotNull(reactHost).start()
    }

    override fun stopWaiting() {
      handler.removeCallbacks(onTimeout)
      reactHost?.removeReactInstanceEventListener(this)
    }

    override fun onReactContextInitialized(context: ReactContext) = queue.onReady()

    override fun run(task: HeadlessJsTaskConfig): Int {
      val tasks = HeadlessJsTaskContext.getInstance(checkNotNull(reactContext))
      tasks.addTaskEventListener(this@BankAlertTaskService)
      return tasks.startTask(task)
    }

    // With the id, Android keeps the service if a newer alert is on its way.
    override fun stop() = stopSelf(lastStartId)
  }

  private val queue: TaskQueue<HeadlessJsTaskConfig> = TaskQueue(host)

  /**
   * START_NOT_STICKY: redelivering the intent after a crash would keep the
   * alert text in the system for as long as the restart is delayed, could
   * repeat an alert after the dedupe window, and would crash again if the
   * alert itself caused it. One attempt is deliberate.
   */
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    lastStartId = startId
    val task = getTaskConfig(intent)
    if (task == null) {
      queue.stopIfIdle()
    } else {
      // Again, in case a previous instance released it when it was destroyed
      // after start(). The base class releases it in onDestroy.
      acquireWakeLockNow(this)
      queue.submit(task)
    }
    return START_NOT_STICKY
  }

  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val extras = intent?.extras ?: return null
    return HeadlessJsTaskConfig(TASK_NAME, Arguments.fromBundle(extras), TASK_TIMEOUT_MS, true)
  }

  // No super call: it would stop the service while other alerts wait.
  override fun onHeadlessJsTaskFinish(taskId: Int) = queue.onFinished(taskId)

  override fun onDestroy() {
    host.stopWaiting()
    super.onDestroy()
  }

  internal companion object {
    // Must match BANK_ALERT_TASK in index.ts.
    private const val TASK_NAME = "BankAlertTask"
    private const val TASK_TIMEOUT_MS = 30_000L

    // A cold start took 11 s on an emulator that was still booting.
    private const val STARTUP_TIMEOUT_MS = 60_000L

    /**
     * Returns false if Android did not allow the service to start. Otherwise the
     * phone is kept awake from here on, because the caller's own wake lock ends
     * when it returns and the service starts later. onDestroy releases it.
     */
    fun start(context: Context, alert: BankAlert): Boolean {
      val extras = Bundle().apply {
        putString("channel", alert.channel.value)
        putString("text", alert.text)
        putLong("receivedAt", alert.receivedAt)
        putString("receptionKey", alert.receptionKey)
        putString("sourceKey", alert.sourceKey)
      }
      val started = try {
        context.startService(Intent(context, BankAlertTaskService::class.java).putExtras(extras)) != null
      } catch (_: RuntimeException) {
        false
      }
      if (started) acquireWakeLockNow(context)
      return started
    }
  }
}
