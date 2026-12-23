package expo.modules.savefile

import android.app.Activity
import android.content.Context
import android.content.Intent
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.Serializable

internal data class NewDocument(val name: String, val mimeType: String) : Serializable

/** Android's «Save as». The grant covers that document only and needs no storage permission. */
internal class CreateDocumentContract : AppContextActivityResultContract<NewDocument, String?> {
  override fun createIntent(context: Context, input: NewDocument): Intent =
    Intent(Intent.ACTION_CREATE_DOCUMENT)
      .addCategory(Intent.CATEGORY_OPENABLE)
      .setType(input.mimeType)
      .putExtra(Intent.EXTRA_TITLE, input.name)

  override fun parseResult(input: NewDocument, resultCode: Int, intent: Intent?): String? =
    if (resultCode == Activity.RESULT_OK) intent?.data?.toString() else null
}

class SaveFileModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SaveFile")

    lateinit var launcher: AppContextActivityResultLauncher<NewDocument, String?>

    RegisterActivityContracts {
      launcher = registerForActivityResult(CreateDocumentContract())
    }

    AsyncFunction("createDocument") Coroutine { name: String, mimeType: String ->
      launcher.launch(NewDocument(name, mimeType))
    }
  }
}
