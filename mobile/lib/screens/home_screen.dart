import 'dart:async';

import 'package:flutter/material.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'product_list_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  List<Category> _categories = [];
  List<Product> _featured = [], _flash = [], _latest = [];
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
      final api = Api.instance;
      final categories = api.categories();
      final featured = api.products(featured: true, limit: 8);
      final flash = api.products(flash: true, limit: 8, sort: 'popular');
      final latest = api.products(limit: 8);
      final c = await categories, f = await featured, fl = await flash, l = await latest;
      setState(() {
        _categories = c;
        _featured = f.products;
        _flash = fl.products;
        _latest = l.products;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openList({String? title, String? q, String? category, bool? flash, bool? featured}) {
    Navigator.of(context).push(MaterialPageRoute(
      builder: (_) => ProductListScreen(title: title, query: q, category: category, flash: flash, featured: featured),
    ));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: RefreshIndicator(
        onRefresh: _load,
        child: CustomScrollView(
          slivers: [
            SliverToBoxAdapter(child: _header(context)),
            if (_loading)
              const SliverFillRemaining(child: Center(child: CircularProgressIndicator()))
            else if (_error != null)
              SliverFillRemaining(
                child: EmptyState(
                  icon: Icons.wifi_off_rounded,
                  title: 'Couldn\'t load the store',
                  text: _error,
                  action: SizedBox(width: 160, child: FilledButton(onPressed: _load, child: const Text('Try again'))),
                ),
              )
            else ...[
              SliverToBoxAdapter(child: _hero()),
              SliverToBoxAdapter(child: _perks()),
              const SliverToBoxAdapter(child: SectionHeader('Shop by category')),
              SliverToBoxAdapter(child: _categoryStrip()),
              if (_flash.isNotEmpty) SliverToBoxAdapter(child: _flashDeals()),
              SliverToBoxAdapter(
                child: SectionHeader('Featured picks',
                    subtitle: 'Hand-picked by the EBK team', onMore: () => _openList(title: 'Featured picks', featured: true)),
              ),
              SliverToBoxAdapter(child: ProductGrid(_featured)),
              SliverToBoxAdapter(
                child: SectionHeader('Just arrived', onMore: () => _openList(title: 'All products')),
              ),
              SliverToBoxAdapter(child: ProductGrid(_latest)),
              const SliverToBoxAdapter(child: SizedBox(height: 32)),
            ],
          ],
        ),
      ),
    );
  }

  Widget _header(BuildContext context) => SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 4),
          child: Column(
            children: [
              Row(
                children: [
                  ClipOval(child: Image.asset('assets/images/logo.png', width: 40, height: 40)),
                  const SizedBox(width: 10),
                  const Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('EBK', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, letterSpacing: -0.6)),
                      Text('Genuine tech, delivered', style: TextStyle(fontSize: 12, color: AppColors.text2)),
                    ],
                  ),
                  const Spacer(),
                  IconButton.filledTonal(
                    onPressed: () {},
                    style: IconButton.styleFrom(backgroundColor: Colors.white, side: const BorderSide(color: AppColors.line)),
                    icon: const Icon(Icons.notifications_none_rounded),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              TextField(
                textInputAction: TextInputAction.search,
                onSubmitted: (q) => q.trim().isEmpty ? null : _openList(title: 'Results for "$q"', q: q.trim()),
                decoration: const InputDecoration(
                  hintText: 'Search phones, laptops, accessories…',
                  prefixIcon: Icon(Icons.search_rounded, color: AppColors.text3),
                ),
              ),
            ],
          ),
        ),
      );

  Widget _hero() {
    final hero = _featured.isNotEmpty ? _featured.first : null;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      child: Container(
        height: 196,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(24),
          gradient: const RadialGradient(
            center: Alignment(1, -1),
            radius: 1.6,
            colors: [Color(0xFF13213F), AppColors.ink],
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: Stack(
          children: [
            Positioned(
              right: -60,
              bottom: -80,
              child: Container(
                width: 240,
                height: 240,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(colors: [AppColors.brand.withValues(alpha: 0.55), Colors.transparent]),
                ),
              ),
            ),
            if (hero != null)
              Positioned(
                right: 14,
                top: 18,
                bottom: 18,
                child: AspectRatio(
                  aspectRatio: 0.82,
                  child: ClipRRect(borderRadius: BorderRadius.circular(18), child: NetImage(hero.image)),
                ),
              ),
            Padding(
              padding: const EdgeInsets.all(20),
              child: SizedBox(
                width: 190,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('NEW SEASON',
                        style: TextStyle(color: AppColors.sky, fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 1.2)),
                    const SizedBox(height: 8),
                    const Text('Premium tech.\nHonest prices.',
                        style: TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w800, height: 1.1, letterSpacing: -0.8)),
                    const Spacer(),
                    FilledButton(
                      onPressed: () => _openList(title: 'All products'),
                      style: FilledButton.styleFrom(minimumSize: const Size(0, 42), padding: const EdgeInsets.symmetric(horizontal: 18)),
                      child: const Row(mainAxisSize: MainAxisSize.min, children: [
                        Text('Shop now'),
                        SizedBox(width: 6),
                        Icon(Icons.arrow_forward_rounded, size: 18),
                      ]),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _perks() {
    const perks = [
      (Icons.local_shipping_outlined, 'Fast delivery'),
      (Icons.verified_outlined, '100% genuine'),
      (Icons.lock_outline_rounded, 'Secure pay'),
    ];
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: Row(
        children: [
          for (final (icon, label) in perks)
            Expanded(
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: 4),
                padding: const EdgeInsets.symmetric(vertical: 12),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.line),
                ),
                child: Column(children: [
                  Icon(icon, color: AppColors.brand, size: 20),
                  const SizedBox(height: 4),
                  Text(label, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600)),
                ]),
              ),
            ),
        ],
      ),
    );
  }

  Widget _categoryStrip() => SizedBox(
        height: 104,
        child: ListView.separated(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          scrollDirection: Axis.horizontal,
          itemCount: _categories.length,
          separatorBuilder: (_, _) => const SizedBox(width: 12),
          itemBuilder: (_, i) {
            final c = _categories[i];
            return GestureDetector(
              onTap: () => _openList(title: c.name, category: c.slug),
              child: SizedBox(
                width: 76,
                child: Column(children: [
                  Container(
                    width: 68,
                    height: 68,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: AppColors.line),
                    ),
                    child: Icon(categoryIcon(c.icon), color: AppColors.brand, size: 28),
                  ),
                  const SizedBox(height: 8),
                  Text(c.name.split(' ').first,
                      maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                ]),
              ),
            );
          },
        ),
      );

  Widget _flashDeals() => Container(
        margin: const EdgeInsets.fromLTRB(16, 28, 16, 0),
        padding: const EdgeInsets.fromLTRB(0, 18, 0, 18),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(24),
          gradient: const LinearGradient(colors: [AppColors.ink, Color(0xFF10203F)], begin: Alignment.topLeft, end: Alignment.bottomRight),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(children: [
                const Icon(Icons.bolt_rounded, color: Color(0xFFFFCF3D), size: 26),
                const SizedBox(width: 6),
                const Text('Flash deals', style: TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w800)),
                const Spacer(),
                const _Countdown(),
              ]),
            ),
            const SizedBox(height: 14),
            SizedBox(
              height: 292,
              child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                scrollDirection: Axis.horizontal,
                itemCount: _flash.length,
                separatorBuilder: (_, _) => const SizedBox(width: 12),
                itemBuilder: (_, i) => SizedBox(width: 168, child: ProductCard(_flash[i])),
              ),
            ),
          ],
        ),
      );
}

class _Countdown extends StatefulWidget {
  const _Countdown();
  @override
  State<_Countdown> createState() => _CountdownState();
}

class _CountdownState extends State<_Countdown> {
  late Timer _t;
  @override
  void initState() {
    super.initState();
    _t = Timer.periodic(const Duration(seconds: 1), (_) => setState(() {}));
  }

  @override
  void dispose() {
    _t.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now();
    final left = DateTime(now.year, now.month, now.day, 23, 59, 59).difference(now);
    String two(int n) => n.toString().padLeft(2, '0');
    final parts = [two(left.inHours), two(left.inMinutes % 60), two(left.inSeconds % 60)];
    return Row(
      children: [
        for (var i = 0; i < 3; i++) ...[
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 5),
            decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(8)),
            child: Text(parts[i],
                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontFeatures: [FontFeature.tabularFigures()])),
          ),
          if (i < 2) const Text(' : ', style: TextStyle(color: Colors.white54)),
        ],
      ],
    );
  }
}
