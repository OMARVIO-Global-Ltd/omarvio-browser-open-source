package com.omarvio.browser

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Compact Android UI section for:
 * 1) Multi-Persona / Ephemeral Container switcher (Layer 29)
 * 2) Per-Site Permission Firewall Allow/Deny rule viewer (Layer 34)
 */
@Composable
internal fun PermissionFirewallAndPersonaSection(
    palette: OmarvioUiPalette,
    locale: ActiveAppLocale
) {
    val context = LocalContext.current
    val ui = remember(locale.code) { V247ShieldsI18n.labels(locale) }
    var activePersona by remember { mutableStateOf(PersonaManager.activePersona) }
    var refreshTick by remember { mutableIntStateOf(0) }
    val rules = remember(refreshTick) { PermissionFirewall.listRules(context) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 6.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // Container Persona Switcher
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(palette.cardBgAlt)
                .border(1.dp, palette.border, RoundedCornerShape(12.dp))
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = ui.personaTitle,
                    color = palette.accentCyan,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = ui.wipeEphemeral,
                    color = Color(0xFFF43F5E),
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(Color(0xFFF43F5E).copy(alpha = 0.14f))
                        .clickable { PersonaManager.clearEphemeralData() }
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                )
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                PersonaManager.supportedPersonas.forEach { pid ->
                    val selected = activePersona == pid
                    val label = when (pid) {
                        "work" -> "Work"
                        "research" -> "Lab"
                        "ephemeral" -> "Temp"
                        else -> "Main"
                    }
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (selected) palette.accentCyan.copy(alpha = 0.18f) else palette.cardBg)
                            .border(1.dp, if (selected) palette.accentCyan.copy(alpha = 0.55f) else palette.border, RoundedCornerShape(8.dp))
                            .clickable {
                                activePersona = PersonaManager.setPersona(context, pid)
                            }
                            .padding(vertical = 6.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = label,
                            color = if (selected) palette.accentCyan else palette.textSecondary,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }

        // Permission Firewall Saved Rules Manager
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(palette.cardBgAlt)
                .border(1.dp, palette.border, RoundedCornerShape(12.dp))
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = ui.firewallTitle,
                    color = palette.accentCyan,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                if (rules.isNotEmpty()) {
                    Text(
                        text = ui.firewallClear,
                        color = palette.textMuted,
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.clickable {
                            PermissionFirewall.clearAll(context)
                            refreshTick += 1
                        }
                    )
                }
            }
            if (rules.isEmpty()) {
                Text(
                    text = ui.firewallEmpty,
                    color = palette.textMuted,
                    fontSize = 10.sp
                )
            } else {
                rules.take(12).forEach { rule ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f).padding(end = 6.dp)) {
                            Text(
                                text = rule.host,
                                color = palette.textPrimary,
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = rule.capability.uppercase(),
                                color = palette.textMuted,
                                fontSize = 9.sp
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(
                                text = if (rule.allowed) "ALLOW" else "DENY",
                                color = if (rule.allowed) palette.accentGreen else Color(0xFFEF4444),
                                fontSize = 9.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background((if (rule.allowed) palette.accentGreen else Color(0xFFEF4444)).copy(alpha = 0.16f))
                                    .clickable {
                                        PermissionFirewall.setDecision(context, rule.host, rule.capability, !rule.allowed)
                                        refreshTick += 1
                                    }
                                    .padding(horizontal = 7.dp, vertical = 3.dp)
                            )
                            Text(
                                text = "×",
                                color = palette.textMuted,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.clickable {
                                    PermissionFirewall.removeRule(context, rule.host, rule.capability)
                                    refreshTick += 1
                                }.padding(horizontal = 4.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}
