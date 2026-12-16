import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/theme.dart';
import '../services/api.dart';
import '../widgets/common.dart';

class ShopsScreen extends StatefulWidget {
  const ShopsScreen({super.key});

  @override
  State<ShopsScreen> createState() => _ShopsScreenState();
}

class _ShopsScreenState extends State<ShopsScreen> {
  List<Map<String, dynamic>> _shops = [];
  String _q = '';
  String? _active;
  String? _error;
  bool _ready = false;

  @override
  void initState() {
    super.initState();
    Api.instance.shops().then((list) {
      if (!mounted) return;
      setState(() {
        _shops = list;
        _active = list.isNotEmpty ? '${list.first['_id']}' : null;
        _ready = true;
      });
    }).catchError((e) {
      if (mounted) setState(() {
        _error = '$e';
        _ready = true;
      });
    });
  }

  String _place(Map<String, dynamic> shop) =>
      [shop['address'], shop['city'], shop['region']].where((p) => '$p'.trim().isNotEmpty).join(', ');

  @override
  Widget build(BuildContext context) {
    final needle = _q.trim().toLowerCase();
    final list = needle.isEmpty
        ? _shops
        : _shops.where((s) => [s['name'], s['address'], s['phone'], s['city'], s['region']].join(' ').toLowerCase().contains(needle)).toList();
    final selected = list.cast<Map<String, dynamic>?>().firstWhere((s) => '${s?['_id']}' == _active, orElse: () => list.isNotEmpty ? list.first : null);

    return Scaffold(
      appBar: AppBar(title: const Text('Store locator')),
      body: !_ready
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? EmptyState(icon: Icons.wifi_off_rounded, title: 'Couldn\'t load shops', text: _error)
              : ListView(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                  children: [
                    TextField(
                      decoration: const InputDecoration(hintText: 'Search by branch, address or town…', prefixIcon: Icon(Icons.search_rounded)),
                      onChanged: (v) => setState(() => _q = v),
                    ),
                    const SizedBox(height: 14),
                    if (selected != null) ...[
                      GestureDetector(
                        onTap: '${selected['mapsUrl'] ?? ''}'.isEmpty
                            ? null
                            : () => launchUrl(Uri.parse('${selected['mapsUrl']}'), mode: LaunchMode.externalApplication),
                        child: Container(
                          height: 180,
                          decoration: BoxDecoration(
                            color: const Color(0xFFE8EEF6),
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: AppColors.line),
                          ),
                          child: const Center(
                            child: Column(mainAxisSize: MainAxisSize.min, children: [
                              Icon(Icons.map_rounded, size: 42, color: AppColors.brand),
                              SizedBox(height: 8),
                              Text('Open map', style: TextStyle(fontWeight: FontWeight.w700)),
                            ]),
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16), border: Border.all(color: AppColors.line)),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text('${selected['name']}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
                          const SizedBox(height: 6),
                          Text(_place(selected), style: const TextStyle(color: AppColors.text2)),
                          if ('${selected['phone'] ?? ''}'.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            Text('${selected['phone']}'),
                          ],
                          if ('${selected['mapsUrl'] ?? ''}'.isNotEmpty) ...[
                            const SizedBox(height: 12),
                            FilledButton(
                              style: FilledButton.styleFrom(backgroundColor: AppColors.ink),
                              onPressed: () => launchUrl(Uri.parse('${selected['mapsUrl']}'), mode: LaunchMode.externalApplication),
                              child: const Text('Directions'),
                            ),
                          ],
                        ]),
                      ),
                      const SizedBox(height: 16),
                    ],
                    for (final shop in list)
                      ListTile(
                        selected: '${shop['_id']}' == '${selected?['_id']}',
                        selectedTileColor: const Color(0xFFF4F8FB),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                        title: Text('${shop['name']}', style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text(_place(shop)),
                        trailing: const Icon(Icons.navigation_outlined, size: 18),
                        onTap: () => setState(() => _active = '${shop['_id']}'),
                      ),
                    if (list.isEmpty) const Padding(padding: EdgeInsets.all(24), child: Text('No branches match that search.')),
                  ],
                ),
    );
  }
}
