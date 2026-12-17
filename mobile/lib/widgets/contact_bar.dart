import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../state/app_state.dart';

const _blue = Color(0xFF0B3D91);
const _red = Color(0xFFC41E3A);

/// Split announcement / flash + contacts bar. Stays put while the page scrolls.
class ContactBar extends StatefulWidget {
  const ContactBar({super.key});

  @override
  State<ContactBar> createState() => _ContactBarState();
}

class _ContactBarState extends State<ContactBar> {
  Timer? _announceTimer;
  Timer? _tickTimer;
  int _index = 0;
  DateTime _now = DateTime.now();

  @override
  void dispose() {
    _announceTimer?.cancel();
    _tickTimer?.cancel();
    super.dispose();
  }

  void _ensureTimers(int announceCount, bool needTick) {
    if (announceCount < 2) {
      _announceTimer?.cancel();
      _announceTimer = null;
    } else {
      _announceTimer ??= Timer.periodic(const Duration(seconds: 4), (_) {
        if (!mounted) return;
        setState(() => _index++);
      });
    }
    if (!needTick) {
      _tickTimer?.cancel();
      _tickTimer = null;
      return;
    }
    _tickTimer ??= Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(() => _now = DateTime.now());
    });
  }

  Future<void> _open(String url) async {
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  String _pad(int n) => n.toString().padLeft(2, '0');

  @override
  Widget build(BuildContext context) {
    final settings = context.watch<SettingsState>().settings;
    final lines = settings.announcements;
    final flash = settings.flashDeal;
    final timing = flash.enabled ? flash.countdown(_now) : (label: 'Ends in', left: Duration.zero, show: false);
    _ensureTimers(lines.length, timing.show);
    final line = lines.isEmpty ? null : lines[_index % lines.length]['text'];
    final rawPhones = '${settings.footer['phone'] ?? ''}'.split(RegExp(r'[/|,]')).map((p) => p.trim()).where((p) => p.isNotEmpty).toList();
    final whatsapp = '${settings.footer['whatsapp'] ?? ''}'.trim();
    final narrow = MediaQuery.sizeOf(context).width < 420;
    final left = timing.left;
    final d = left.inDays;
    final h = left.inHours % 24;
    final m = left.inMinutes % 60;
    final s = left.inSeconds % 60;

    return Material(
      color: _blue,
      child: SafeArea(
        bottom: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (line != null)
              Container(
                width: double.infinity,
                color: _blue,
                padding: const EdgeInsets.fromLTRB(14, 8, 14, 6),
                child: Row(
                  children: [
                    const Icon(Icons.local_shipping_outlined, size: 16, color: Color(0xFFFFD54A)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        line.toUpperCase(),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w900,
                          fontSize: 12.5,
                          letterSpacing: 0.4,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            Container(
              width: double.infinity,
              color: _red,
              padding: const EdgeInsets.fromLTRB(12, 6, 12, 8),
              child: Row(
                children: [
                  if (timing.show) ...[
                    Flexible(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: Row(
                          children: [
                            if (!narrow)
                              Text(
                                timing.label.toUpperCase(),
                                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 10),
                              ),
                            if (!narrow) const SizedBox(width: 6),
                            _box('${_pad(d)}D'),
                            const SizedBox(width: 3),
                            _box('${_pad(h)}H'),
                            const SizedBox(width: 3),
                            _box('${_pad(m)}M'),
                            const SizedBox(width: 3),
                            _box('${_pad(s)}S'),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                  ],
                  if (rawPhones.isNotEmpty || whatsapp.isNotEmpty)
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        for (final phone in rawPhones.take(1)) ...[
                          _ContactChip(
                            icon: Icons.phone,
                            label: phone,
                            iconOnly: narrow,
                            filled: false,
                            onTap: () => _open('tel:${phone.replaceAll(RegExp(r'[^\d+]'), '')}'),
                          ),
                          const SizedBox(width: 6),
                        ],
                        if (whatsapp.isNotEmpty)
                          _ContactChip(
                            icon: Icons.chat,
                            label: whatsapp,
                            iconOnly: narrow,
                            filled: true,
                            onTap: () {
                              var digits = whatsapp.replaceAll(RegExp(r'\D'), '');
                              if (digits.startsWith('0')) digits = '233${digits.substring(1)}';
                              _open('https://wa.me/$digits');
                            },
                          ),
                      ],
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _box(String text) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
        decoration: BoxDecoration(color: Colors.black, borderRadius: BorderRadius.circular(6)),
        child: Text(text, style: const TextStyle(color: Color(0xFFFFD54A), fontWeight: FontWeight.w900, fontSize: 11, fontFeatures: [FontFeature.tabularFigures()])),
      );
}

class _ContactChip extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool iconOnly;
  final bool filled;
  final VoidCallback onTap;

  const _ContactChip({
    required this.icon,
    required this.label,
    required this.iconOnly,
    required this.filled,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final bg = filled ? const Color(0xFF25D366) : Colors.white;
    final fg = filled ? Colors.white : _blue;
    if (iconOnly) {
      return Material(
        color: bg,
        shape: const CircleBorder(),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: SizedBox(width: 34, height: 34, child: Icon(icon, size: 16, color: fg)),
        ),
      );
    }
    return Material(
      color: bg,
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 14, color: fg),
              const SizedBox(width: 6),
              Text(label, style: TextStyle(color: fg, fontWeight: FontWeight.w800, fontSize: 12)),
            ],
          ),
        ),
      ),
    );
  }
}
