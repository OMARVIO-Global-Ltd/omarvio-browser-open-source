package com.omarvio.browser

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.omarvio.browser.OmarvioIcons as Icons
import java.util.concurrent.Executors

/**
 * OMARVIO Native CameraX + ML Kit On-Device Lens (0 Server Calls)
 * Mode 1: Real-time QR / Barcode scanner + Link Clinic threat guard
 * Mode 2: On-device Image OCR (Camera frame or Gallery photo) with Copy, Search, Translate & Speak
 */
@OptIn(ExperimentalGetImage::class)
@Composable
internal fun NativeLensScannerDialog(
    themeMode: String = AdBlockEngine.themeMode,
    onDismiss: () -> Unit,
    onOpenUrl: (String) -> Unit,
    onSearchText: (String) -> Unit,
    onTranslateText: (String) -> Unit,
    onSpeakText: (String) -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val p = rememberAnimatedOmarvioPalette(themeMode)

    var scanMode by remember { mutableStateOf("qr") } // "qr" | "ocr"
    var torchEnabled by remember { mutableStateOf(false) }
    var boundCamera by remember { mutableStateOf<Camera?>(null) }
    var detectedQrRaw by remember { mutableStateOf("") }
    var detectedQrAudit by remember { mutableStateOf<AdBlockEngine.LinkClinicReport?>(null) }
    var detectedOcrText by remember { mutableStateOf("") }
    var ocrTriggerRequested by remember { mutableStateOf(false) }
    var isProcessingGallery by remember { mutableStateOf(false) }

    val analysisExecutor = remember { Executors.newSingleThreadExecutor() }
    val barcodeScanner = remember {
        BarcodeScanning.getClient(
            BarcodeScannerOptions.Builder()
                .setBarcodeFormats(Barcode.FORMAT_ALL_FORMATS)
                .build()
        )
    }
    val textRecognizer = remember {
        TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    }

    DisposableEffect(Unit) {
        onDispose {
            try { barcodeScanner.close() } catch (_: Exception) {}
            try { textRecognizer.close() } catch (_: Exception) {}
            try { analysisExecutor.shutdown() } catch (_: Exception) {}
        }
    }

    LaunchedEffect(torchEnabled, boundCamera) {
        try {
            boundCamera?.cameraControl?.enableTorch(torchEnabled)
        } catch (_: Exception) {
        }
    }

    val galleryPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        isProcessingGallery = true
        try {
            val img = InputImage.fromFilePath(context, uri)
            if (scanMode == "qr") {
                barcodeScanner.process(img)
                    .addOnSuccessListener { list ->
                        isProcessingGallery = false
                        val raw = list.firstOrNull()?.rawValue?.trim().orEmpty()
                        if (raw.isNotEmpty()) {
                            detectedQrRaw = raw
                            detectedQrAudit = if (raw.startsWith("http://", true) || raw.startsWith("https://", true) || (raw.contains(".") && !raw.contains(" "))) {
                                AdBlockEngine.analyzeLinkClinic(raw)
                            } else null
                        } else {
                            Toast.makeText(context, "ছবিতে কোনো QR বা বারকোড পাওয়া যায়নি", Toast.LENGTH_SHORT).show()
                        }
                    }
                    .addOnFailureListener {
                        isProcessingGallery = false
                        Toast.makeText(context, "ছবি প্রসেস করা যায়নি", Toast.LENGTH_SHORT).show()
                    }
            } else {
                textRecognizer.process(img)
                    .addOnSuccessListener { visionText ->
                        isProcessingGallery = false
                        val clean = visionText.text.trim()
                        if (clean.isNotEmpty()) {
                            detectedOcrText = clean
                        } else {
                            Toast.makeText(context, "ছবিতে পঠনযোগ্য কোনো লেখা পাওয়া যায়নি", Toast.LENGTH_SHORT).show()
                        }
                    }
                    .addOnFailureListener {
                        isProcessingGallery = false
                        Toast.makeText(context, "OCR প্রসেস করা যায়নি", Toast.LENGTH_SHORT).show()
                    }
            }
        } catch (_: Exception) {
            isProcessingGallery = false
            Toast.makeText(context, "ফাইল পড়া যায়নি", Toast.LENGTH_SHORT).show()
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black)
        ) {
            AndroidView(
                factory = { ctx ->
                    val previewView = PreviewView(ctx).apply {
                        scaleType = PreviewView.ScaleType.FILL_CENTER
                    }
                    val cameraProviderFuture = ProcessCameraProvider.getInstance(ctx)
                    cameraProviderFuture.addListener({
                        try {
                            val cameraProvider = cameraProviderFuture.get()
                            val preview = Preview.Builder().build().also {
                                it.setSurfaceProvider(previewView.surfaceProvider)
                            }
                            val imageAnalyzer = ImageAnalysis.Builder()
                                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                                .build()
                            var lastScanMs = 0L
                            imageAnalyzer.setAnalyzer(analysisExecutor) { imageProxy ->
                                val now = System.currentTimeMillis()
                                val mediaImage = imageProxy.image
                                if (mediaImage == null || (scanMode == "qr" && detectedQrRaw.isNotEmpty()) || (scanMode == "ocr" && !ocrTriggerRequested)) {
                                    imageProxy.close()
                                    return@setAnalyzer
                                }
                                if (scanMode == "qr" && now - lastScanMs < 420L) {
                                    imageProxy.close()
                                    return@setAnalyzer
                                }
                                lastScanMs = now
                                val inputImg = InputImage.fromMediaImage(mediaImage, imageProxy.imageInfo.rotationDegrees)
                                if (scanMode == "qr") {
                                    barcodeScanner.process(inputImg)
                                        .addOnSuccessListener { barcodes ->
                                            val raw = barcodes.firstOrNull()?.rawValue?.trim().orEmpty()
                                            if (raw.isNotEmpty() && detectedQrRaw.isEmpty()) {
                                                detectedQrRaw = raw
                                                detectedQrAudit = if (raw.startsWith("http://", true) || raw.startsWith("https://", true) || (raw.contains(".") && !raw.contains(" "))) {
                                                    AdBlockEngine.analyzeLinkClinic(raw)
                                                } else null
                                            }
                                        }
                                        .addOnCompleteListener { imageProxy.close() }
                                } else {
                                    ocrTriggerRequested = false
                                    textRecognizer.process(inputImg)
                                        .addOnSuccessListener { txt ->
                                            val extracted = txt.text.trim()
                                            if (extracted.isNotEmpty()) {
                                                detectedOcrText = extracted
                                            } else {
                                                ContextCompat.getMainExecutor(ctx).execute {
                                                    Toast.makeText(ctx, "ক্যামেরার ফ্রেমে পরিষ্কার লেখা পাওয়া যায়নি", Toast.LENGTH_SHORT).show()
                                                }
                                            }
                                        }
                                        .addOnCompleteListener { imageProxy.close() }
                                }
                            }
                            cameraProvider.unbindAll()
                            boundCamera = cameraProvider.bindToLifecycle(
                                lifecycleOwner,
                                CameraSelector.DEFAULT_BACK_CAMERA,
                                preview,
                                imageAnalyzer
                            )
                        } catch (_: Exception) {
                        }
                    }, ContextCompat.getMainExecutor(ctx))
                    previewView
                },
                modifier = Modifier.fillMaxSize()
            )

            // Top Lens Controls
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(18.dp))
                            .background(Color.Black.copy(alpha = 0.68f))
                            .border(1.dp, Color.White.copy(alpha = 0.18f), RoundedCornerShape(18.dp))
                            .padding(horizontal = 12.dp, vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Default.QrCodeScanner, contentDescription = null, tint = Color(0xFF22D3EE), modifier = Modifier.size(18.dp))
                        Text("OMARVIO On-Device Lens", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        IconButton(
                            onClick = { torchEnabled = !torchEnabled },
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(Color.Black.copy(alpha = 0.68f))
                        ) {
                            Icon(
                                if (torchEnabled) Icons.Default.FlashOn else Icons.Default.FlashOff,
                                contentDescription = "Flash",
                                tint = if (torchEnabled) Color(0xFFFACC15) else Color.White,
                                modifier = Modifier.size(19.dp)
                            )
                        }
                        IconButton(
                            onClick = onDismiss,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(Color.Black.copy(alpha = 0.68f))
                        ) {
                            Icon(Icons.Default.Close, contentDescription = "Close", tint = Color.White, modifier = Modifier.size(19.dp))
                        }
                    }
                }

                // Mode Switcher: QR / OCR
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color.Black.copy(alpha = 0.68f))
                        .border(1.dp, Color.White.copy(alpha = 0.16f), RoundedCornerShape(14.dp))
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    val qrSelected = scanMode == "qr"
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (qrSelected) Color(0xFF06B6D4) else Color.Transparent)
                            .clickable {
                                scanMode = "qr"
                                detectedOcrText = ""
                            }
                            .padding(vertical = 8.dp)
                    ) {
                        Text(
                            "QR ও বারকোড",
                            color = if (qrSelected) Color.Black else Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    val ocrSelected = scanMode == "ocr"
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (ocrSelected) Color(0xFF06B6D4) else Color.Transparent)
                            .clickable {
                                scanMode = "ocr"
                                detectedQrRaw = ""
                                detectedQrAudit = null
                            }
                            .padding(vertical = 8.dp)
                    ) {
                        Text(
                            "ছবির লেখা (OCR)",
                            color = if (ocrSelected) Color.Black else Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }

            // Center Scan Guide Frame
            if (detectedQrRaw.isEmpty() && detectedOcrText.isEmpty()) {
                Box(
                    modifier = Modifier
                        .align(Alignment.Center)
                        .size(230.dp)
                        .border(2.dp, Color(0xFF22D3EE).copy(alpha = 0.85f), RoundedCornerShape(22.dp))
                )
            }

            // Bottom Action Bar / Result Sheet
            Column(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (detectedQrRaw.isNotEmpty()) {
                    val audit = detectedQrAudit
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(20.dp))
                            .background(p.sheetBg)
                            .border(1.dp, p.border, RoundedCornerShape(20.dp))
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = if (audit != null) "Link Clinic যাচাইকৃত QR" else "স্ক্যানকৃত টেক্সট / কোড",
                                color = p.accentCyan,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "পুনরায় স্ক্যান",
                                color = p.textMuted,
                                fontSize = 11.sp,
                                modifier = Modifier.clickable {
                                    detectedQrRaw = ""
                                    detectedQrAudit = null
                                }
                            )
                        }
                        Text(
                            text = audit?.cleanedUrl ?: detectedQrRaw,
                            color = p.textPrimary,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 3,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (audit != null) {
                            val badgeColor = when (audit.riskLevel) {
                                "high" -> p.dangerText
                                "caution" -> Color(0xFFF59E0B)
                                else -> p.accentGreen
                            }
                            Text(
                                text = audit.findings.joinToString(" · "),
                                color = badgeColor,
                                fontSize = 11.sp
                            )
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = {
                                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                    cm?.setPrimaryClip(ClipData.newPlainText("OMARVIO Lens", audit?.cleanedUrl ?: detectedQrRaw))
                                    Toast.makeText(context, "কপি হয়েছে", Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(Icons.Default.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("কপি", fontSize = 12.sp)
                            }
                            Button(
                                onClick = {
                                    val target = audit?.cleanedUrl ?: detectedQrRaw
                                    onDismiss()
                                    if (audit != null) {
                                        onOpenUrl(target)
                                    } else {
                                        onSearchText(target)
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = if (audit?.riskLevel == "high") Color(0xFFDC2626) else p.accentCyan,
                                    contentColor = if (audit?.riskLevel == "high") Color.White else p.accentTextOnCyan
                                ),
                                modifier = Modifier.weight(1.4f)
                            ) {
                                Text(
                                    text = if (audit == null) "সার্চ করুন" else if (audit.riskLevel == "high") "সতর্কতা সত্ত্বেও খুলুন" else "খুলুন",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                } else if (detectedOcrText.isNotEmpty()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 310.dp)
                            .clip(RoundedCornerShape(20.dp))
                            .background(p.sheetBg)
                            .border(1.dp, p.border, RoundedCornerShape(20.dp))
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("শনাক্তকৃত লেখা (On-Device OCR)", color = p.accentCyan, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            Text(
                                "নতুন ক্যাপচার",
                                color = p.textMuted,
                                fontSize = 11.sp,
                                modifier = Modifier.clickable { detectedOcrText = "" }
                            )
                        }
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f, fill = false)
                                .clip(RoundedCornerShape(12.dp))
                                .background(p.cardBg)
                                .verticalScroll(rememberScrollState())
                                .padding(10.dp)
                        ) {
                            Text(detectedOcrText, color = p.textPrimary, fontSize = 12.5.sp, lineHeight = 18.sp)
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            OutlinedButton(
                                onClick = {
                                    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                    cm?.setPrimaryClip(ClipData.newPlainText("OMARVIO OCR", detectedOcrText))
                                    Toast.makeText(context, "কপি হয়েছে", Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier.weight(1f)
                            ) { Text("কপি", fontSize = 11.sp) }
                            OutlinedButton(
                                onClick = { onTranslateText(detectedOcrText) },
                                modifier = Modifier.weight(1f)
                            ) { Text("অনুবাদ", fontSize = 11.sp) }
                            OutlinedButton(
                                onClick = { onSpeakText(detectedOcrText) },
                                modifier = Modifier.weight(1f)
                            ) { Text("শুনুন", fontSize = 11.sp) }
                            Button(
                                onClick = {
                                    val q = detectedOcrText.replace("\n", " ").take(180)
                                    onDismiss()
                                    onSearchText(q)
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = p.accentCyan, contentColor = p.accentTextOnCyan),
                                modifier = Modifier.weight(1.1f)
                            ) { Text("সার্চ", fontSize = 11.sp, fontWeight = FontWeight.Bold) }
                        }
                    }
                } else {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Button(
                            onClick = { galleryPicker.launch("image/*") },
                            enabled = !isProcessingGallery,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color.Black.copy(alpha = 0.72f),
                                contentColor = Color.White
                            ),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.PhotoLibrary, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (isProcessingGallery) "প্রসেস হচ্ছে..." else "গ্যালারি ছবি", fontSize = 12.sp)
                        }
                        if (scanMode == "ocr") {
                            Button(
                                onClick = { ocrTriggerRequested = true },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color(0xFF06B6D4),
                                    contentColor = Color.Black
                                ),
                                modifier = Modifier.weight(1.2f)
                            ) {
                                Icon(Icons.Default.TextFields, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("লেখা পড়ুন (OCR)", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                    Text(
                        text = if (scanMode == "qr") "QR কোড বা বারকোডের দিকে ক্যামেরা ধরুন (সম্পূর্ণ অফলাইন)" else "ক্যামেরার দিকে লেখা ধরুন, তারপর 'লেখা পড়ুন' চাপুন",
                        color = Color.White.copy(alpha = 0.8f),
                        fontSize = 11.sp,
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    )
                }
            }
        }
    }
}
