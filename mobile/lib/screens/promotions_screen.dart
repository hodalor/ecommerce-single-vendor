import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../state/app_state.dart';
import '../widgets/common.dart';

class PromotionsScreen extends StatefulWidget {
  const PromotionsScreen({super.key});

  @override
  State<PromotionsScreen> createState() => _PromotionsScreenState();
}

class _PromotionsScreenState extends State<PromotionsScreen> {
  List<Map<String, dynamic>> _promos = const [];
  String _filter = 'all';
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await Api.instance.promotions();
      if (!mounted) return;
      setState(() {
        _promos = list;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final visible = _filter == 'all' ? _promos : _promos.where((p) => '${p['slug']}' == _filter || '${p['_id']}' == _filter).toList();

    return Scaffold(
      appBar: AppBar(title: const Text('Promotions')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
                children: [
                  if (_error != null) Text(_error!, style: const TextStyle(color: AppColors.danger)),
                  if (_promos.length > 1) ...[
                    SizedBox(
                      height: 40,
                      child: ListView(
                        scrollDirection: Axis.horizontal,
                        children: [
                          _chip('All', 'all'),
                          for (final p in _promos) _chip('${p['name']}', '${p['slug'] ?? p['_id']}'),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                  ],
                  if (_promos.isEmpty)
                    const EmptyState(
                      icon: Icons.local_offer_outlined,
                      title: 'No active promotions',
                      text: 'Check back soon for deals and combo offers.',
                    ),
                  for (final promo in visible) ...[
                    Text('${promo['name']}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                    if ('${promo['description'] ?? ''}'.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 4, bottom: 10),
                        child: Text('${promo['description']}', style: const TextStyle(color: AppColors.text2)),
                      ),
                    if (promo['phase'] == 'upcoming')
                      Container(
                        margin: const EdgeInsets.only(bottom: 20),
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: AppColors.line),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('${promo['name']} is coming soon', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                            const SizedBox(height: 8),
                            Text(
                              '${promo['comingSoonMessage'] ?? promo['description'] ?? 'This promotion will open when the start time arrives.'}',
                              style: const TextStyle(color: AppColors.text2, height: 1.4),
                            ),
                          ],
                        ),
                      )
                    else ...[
                      for (final raw in ((promo['products'] as List?) ?? []))
                        _DealTile(Map<String, dynamic>.from(raw as Map)),
                      for (final raw in ((promo['combos'] as List?) ?? []))
                        _ComboTile(Combo.fromJson(Map<String, dynamic>.from(raw as Map))),
                      if (((promo['products'] as List?) ?? []).isEmpty && ((promo['combos'] as List?) ?? []).isEmpty)
                        const Padding(
                          padding: EdgeInsets.only(bottom: 16),
                          child: Text('Deals will appear here once products or combos are added.', style: TextStyle(color: AppColors.text2)),
                        ),
                    ],
                    const SizedBox(height: 12),
                  ],
                ],
              ),
            ),
    );
  }

  Widget _chip(String label, String value) {
    final active = _filter == value;
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(label),
        selected: active,
        onSelected: (_) => setState(() => _filter = value),
      ),
    );
  }
}

class _DealTile extends StatelessWidget {
  final Map<String, dynamic> deal;
  const _DealTile(this.deal);

  @override
  Widget build(BuildContext context) {
    final product = Map<String, dynamic>.from((deal['product'] as Map?) ?? {});
    final name = '${product['name'] ?? 'Product'}';
    final promoPrice = (deal['promoPrice'] as num?)?.toDouble() ?? 0;
    final original = (deal['originalPrice'] as num?)?.toDouble() ?? (product['price'] as num?)?.toDouble() ?? 0;
    final image = ((product['images'] as List?)?.isNotEmpty == true) ? '${product['images'][0]}' : null;

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.line),
      ),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: SizedBox(width: 72, height: 72, child: NetImage(image)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                Row(
                  children: [
                    Text(formatPrice(promoPrice), style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.success)),
                    if (original > promoPrice) ...[
                      const SizedBox(width: 8),
                      Text(formatPrice(original), style: const TextStyle(decoration: TextDecoration.lineThrough, color: AppColors.danger, fontSize: 12)),
                    ],
                  ],
                ),
              ],
            ),
          ),
          FilledButton(
            onPressed: () {
              context.read<CartState>().addPromoDeal(deal);
              ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$name added to cart')));
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }
}

class _ComboTile extends StatelessWidget {
  final Combo combo;
  const _ComboTile(this.combo);

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.line),
      ),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: SizedBox(width: 72, height: 72, child: NetImage(combo.image)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(combo.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                Text(formatPrice(combo.price), style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.success)),
              ],
            ),
          ),
          FilledButton(
            onPressed: () {
              context.read<CartState>().addCombo(combo);
              ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('${combo.name} added to cart')));
            },
            child: const Text('Add'),
          ),
        ],
      ),
    );
  }
}
