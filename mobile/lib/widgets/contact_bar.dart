import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/api.dart';
import '../state/app_state.dart';
import '../screens/promotions_screen.dart';

const _blue = Color(0xFF0B3D91);
const _red = Color(0xFFC41E3A);

/// Split announcement / real promo countdown + contacts bar.
class ContactBar extends StatefulWidget {
  const ContactBar({super.key});

  @override
  State<ContactBar> createState() => _ContactBarState();
}

class _ContactBarState extends State<ContactBar> {
  Timer? _announceTimer;
  Timer? _tickTimer;
  Timer? _refreshTimer;
  int _index = 0;
  DateTime _now = DateTime.now();
  Map<String, dynamic>? _headerPromo;

  @override
  void initState() {
    super.initState();
    _loadHeader();
    _refreshTimer = Timer.periodic(const Duration(minutes: 1), (_) => _loadHeader());
  }

  @override
  void dispose() {
    _announceTimer?.cancel();
    _tickTimer?.cancel();
    _refreshTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadHeader() async {
    try {
      final promo = await Api.instance.headerPromotion();
      if (!mounted) return;
      setState(() => _headerPromo = promo);
      _ensureTick(promo != null && promo['showCountdown'] == true && promo['targetAt'] != null);
    } catch (_) {
      if (!mounted) return;
      setState(() => _headerPromo = null);
      _ensureTick(false);
    }
  }

  void _ensureAnnounce(int count) {
    if (count < 2) {
      _announceTimer?.cancel();
      _announceTimer = null;
      return;
    }
    _announceTimer ??= Timer.periodic(const Duration(seconds: 4), (_) {
      if (!mounted) return;
      setState(() => _index++);
    });
  }

  void _ensureTick(bool need) {
    if (!need) {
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
    _ensureAnnounce(lines.length);
    final line = lines.isEmpty ? null : lines[_index % lines.length]['text'];
    final rawPhones = '${settings.footer['phone'] ?? ''}'.split(RegExp(r'[/|,]')).map((p) => p.trim()).where((p) => p.isNotEmpty).toList();
    final whatsapp = '${settings.footer['whatsapp'] ?? ''}'.trim();
    final narrow = MediaQuery.sizeOf(context).width < 420;
    final promo = _headerPromo;
    final showPromo = promo != null;
    final showCount = showPromo && promo['showCountdown'] == true && promo['targetAt'] != null;
    Duration left = Duration.zero;
    if (showCount) {
      final target = DateTime.tryParse('${promo['targetAt']}');
      if (target != null) {
        left = target.difference(_now);
        if (left.isNegative) left = Duration.zero;
      }
    }
    final d = left.inDays;
    final h = left.inHours % 24;
    final m = left.inMinutes % 60;
    final s = left.inSeconds % 60;
    final label = '${promo?['label'] ?? 'Ends in'}'.toUpperCase();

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
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 12.5, letterSpacing: 0.4),
                      ),
                    ),
                  ],
                ),
              ),
            if (showPromo || rawPhones.isNotEmpty || whatsapp.isNotEmpty)
              Container(
                width: double.infinity,
                color: _red,
                padding: const EdgeInsets.fromLTRB(12, 6, 12, 8),
                child: Row(
                  children: [
                    if (showPromo) ...[
                      Flexible(
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Row(
                            children: [
                              if (showCount) ...[
                                if (!narrow)
                                  Text(label, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900, fontSize: 10)),
                                if (!narrow) const SizedBox(width: 6),
                                _box('${_pad(d)}D'),
                                const SizedBox(width: 3),
                                _box('${_pad(h)}H'),
                                const SizedBox(width: 3),
                                _box('${_pad(m)}M'),
                                const SizedBox(width: 3),
                                _box('${_pad(s)}S'),
                                const SizedBox(width: 8),
                              ],
                              Material(
                                color: const Color(0xFFFFD54A),
                                borderRadius: BorderRadius.circular(999),
                                child: InkWell(
                                  borderRadius: BorderRadius.circular(999),
                                  onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PromotionsScreen())),
                                  child: const Padding(
                                    padding: EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                    child: Row(
                                      children: [
                                        Icon(Icons.shopping_bag_outlined, size: 14, color: Colors.black),
                                        SizedBox(width: 4),
                                        Text('SHOP NOW', style: TextStyle(color: Colors.black, fontWeight: FontWeight.w900, fontSize: 11)),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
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
