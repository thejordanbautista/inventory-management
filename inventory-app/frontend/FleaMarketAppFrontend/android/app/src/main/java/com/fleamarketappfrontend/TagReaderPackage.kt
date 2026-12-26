package com.fleamarketappfrontend

import android.net.Uri
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

class TagReaderPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
      listOf(TagReader(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

class TagReader(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = "MTJTagReader"

  @ReactMethod
  fun read(path: String, promise: Promise) {
    val uri = Uri.parse(path)
    if (uri.scheme != "file" && uri.scheme != "content") {
      promise.reject("invalid_photo", "Choose a local photo.")
      return
    }
    try {
      val image = InputImage.fromFilePath(reactApplicationContext, uri)
      val client = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      client.process(image)
          .addOnSuccessListener { promise.resolve(it.text) }
          .addOnFailureListener { promise.reject("unreadable", it) }
          .addOnCompleteListener { client.close() }
    } catch (error: Exception) {
      promise.reject("unreadable", error)
    }
  }
}
