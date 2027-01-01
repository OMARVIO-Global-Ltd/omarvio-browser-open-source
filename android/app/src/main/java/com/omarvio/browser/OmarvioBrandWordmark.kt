package com.omarvio.browser

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Theme-adaptive native brand wordmark: OMΛRVIO BR[O]WSER
 * - Light theme: Deep navy ink (#061A5C) + electric blue Λ (#0080FF)
 * - Dark / OLED theme: Crisp white ink (#FFFFFF) + bright cyan-blue Λ (#38BDF8)
 * - Accessible / search text preserved as exact "OMARVIO BROWSER".
 */
@Composable
internal fun OmarvioBrandWordmark(
    isLight: Boolean,
    fontSize: TextUnit = 23.sp,
    modifier: Modifier = Modifier
) {
    val inkColor = if (isLight) Color(0xFF061A5C) else Color.White
    val accentA = if (isLight) Color(0xFF0080FF) else Color(0xFF38BDF8)
    val aHeight = (fontSize.value * 0.72f).dp
    val aWidth = (fontSize.value * 0.74f).dp
    val oSize = (fontSize.value * 0.88f).dp

    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
        modifier = modifier.clearAndSetSemantics {
            contentDescription = "OMARVIO BROWSER"
        }
    ) {
        Text(
            text = "OM",
            fontSize = fontSize,
            fontWeight = FontWeight.ExtraBold,
            color = inkColor,
            letterSpacing = (-0.3).sp
        )
        Canvas(
            modifier = Modifier
                .padding(horizontal = 0.5.dp)
                .size(width = aWidth, height = aHeight)
        ) {
            val w = size.width
            val h = size.height
            val path = Path().apply {
                moveTo(w * 0.50f, 0f)
                lineTo(w * 0.98f, h)
                lineTo(w * 0.74f, h)
                lineTo(w * 0.50f, h * 0.44f)
                lineTo(w * 0.26f, h)
                lineTo(w * 0.02f, h)
                close()
            }
            drawPath(path = path, color = accentA)
        }
        Text(
            text = "RVIO",
            fontSize = fontSize,
            fontWeight = FontWeight.ExtraBold,
            color = inkColor,
            letterSpacing = (-0.3).sp
        )

        Spacer(modifier = Modifier.width(6.dp))

        Text(
            text = "BR",
            fontSize = fontSize,
            fontWeight = FontWeight.ExtraBold,
            color = inkColor,
            letterSpacing = (-0.3).sp
        )
        Image(
            painter = painterResource(id = R.drawable.omarvio_search_logo),
            contentDescription = null,
            contentScale = ContentScale.Fit,
            modifier = Modifier
                .padding(horizontal = 1.dp)
                .size(oSize)
                .clip(CircleShape)
                .background(Color.White)
        )
        Text(
            text = "WSER",
            fontSize = fontSize,
            fontWeight = FontWeight.ExtraBold,
            color = inkColor,
            letterSpacing = (-0.3).sp
        )
    }
}
