import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../state/app_state.dart';

/// Announcement on the first row, phone numbers on the second. Stays put while the page scrolls.
class ContactBar extends StatefulWidget {
  const ContactBar({super.key});

  @override
  State<ContactBar> createState() => _ContactBarState();
}

class _ContactBarState extends State<ContactBar> {
  Timer? _timer;
  int _index = 0;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _ensureTimer(int count) {
    if (count < 2) {
      _timer?.cancel();
      _timer = null;
      return;
    }
    _timer ??= Timer.periodic(const Duration(seconds: 4), (_) {
      if (!mounted) return;
      setState(() => _index++);
    });
  }

  Future<void> _open(String url) async {
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final settings = context.watch<SettingsState>().settings;
    final lines = settings.announcements;
    _ensureTimer(lines.length);
    final line = lines.isEmpty ? null : lines[_index % lines.length]['text'];
    final rawPhones = '${settings.footer['phone'] ?? ''}'.split(RegExp(r'[/|,]')).map((p) => p.trim()).where((p) => p.isNotEmpty).toList();
    final whatsapp = '${settings.footer['whatsapp'] ?? ''}'.trim();

    return Material(
      color: const Color(0xFFF4FBF7),
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (line != null)
                Row(
                  children: [
                    const Icon(Icons.local_shipping_outlined, size: 16, color: Color(0xFF15803D)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        line,
                        style: const TextStyle(color: Color(0xFF14532D), fontWeight: FontWeight.w800, fontSize: 12.5),
                      ),
                    ),
                  ],
                ),
              if (rawPhones.isNotEmpty || whatsapp.isNotEmpty) ...[
                const SizedBox(height: 6),
                Wrap(
                  alignment: WrapAlignment.center,
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    for (final phone in rawPhones)
                      ActionChip(
                        avatar: const Icon(Icons.phone, size: 14, color: Color(0xFF146C43)),
                        label: Text(phone),
                        onPressed: () => _open('tel:${phone.replaceAll(RegExp(r'[^\d+]'), '')}'),
                        backgroundColor: Colors.white,
                        side: const BorderSide(color: Color(0xFFB7E4C7)),
                        labelStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Color(0xFF146C43)),
                      ),
                    if (whatsapp.isNotEmpty)
                      ActionChip(
                        avatar: const Icon(Icons.chat, size: 14, color: Colors.white),
                        label: Text(whatsapp),
                        onPressed: () {
                          var digits = whatsapp.replaceAll(RegExp(r'\D'), '');
                          if (digits.startsWith('0')) digits = '233${digits.substring(1)}';
                          _open('https://wa.me/$digits');
                        },
                        backgroundColor: const Color(0xFF25D366),
                        labelStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: Colors.white),
                      ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
