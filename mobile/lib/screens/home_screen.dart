import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../state/app_state.dart';
import '../widgets/common.dart';
import 'product_list_screen.dart';
import 'promotions_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _categoryScroll = ScrollController();
  List<Category> _categories = [];
  List<Product> _featured = [], _flash = [], _best = [], _latest = [];
  List<Combo> _combos = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _categoryScroll.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = Api.instance;
      final categories = api.categories();
      final featured = api.products(featured: true, limit: 8, sort: 'featured');
      final flash = api.products(flash: true, limit: 8, sort: 'popular');
      final best = api.products(limit: 8, sort: 'popular');
      final latest = api.products(limit: 8, sort: 'newest');
      final combos = api.liveCombos();
      final c = await categories, f = await featured, fl = await flash, b = await best, l = await latest;
      List<Combo> comboList = const [];
      try {
        comboList = await combos;
      } catch (_) {}
      setState(() {
        _categories = c;
        _featured = f.products;
        _flash = fl.products;
        _best = b.products;
        _latest = l.products;
        _combos = comboList;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openList({String? title, String? q, String? category, String? brand, bool? flash, bool? featured, String? sort}) {
    Navigator.of(context).push(MaterialPageRoute(
      builder: (_) => ProductListScreen(
        title: title,
        query: q,
        category: category,
        brand: brand,
        flash: flash,
        featured: featured,
        sort: sort,
      ),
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
              if (_combos.isNotEmpty) ...[
                SliverToBoxAdapter(
                  child: SectionHeader(
                    'Promotions',
                    subtitle: 'Limited-time deals and combos',
                    onMore: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PromotionsScreen())),
                  ),
                ),
                SliverToBoxAdapter(child: _comboStrip()),
              ],
              if (_flash.isNotEmpty && context.watch<SettingsState>().settings.flashDeal.enabled)
                SliverToBoxAdapter(child: _flashDeals()),
              SliverToBoxAdapter(
                child: SectionHeader('Featured picks',
                    subtitle: 'Hand-picked by the EBK team', onMore: () => _openList(title: 'Featured picks', featured: true, sort: 'featured')),
              ),
              SliverToBoxAdapter(child: ProductGrid(_featured)),
              if (_best.isNotEmpty) ...[
                SliverToBoxAdapter(
                  child: SectionHeader('Best selling',
                      subtitle: 'What customers order most', onMore: () => _openList(title: 'Best selling', sort: 'popular')),
                ),
                SliverToBoxAdapter(child: ProductGrid(_best)),
              ],
              if (context.watch<SettingsState>().settings.brands.isNotEmpty)
                SliverToBoxAdapter(child: _brands()),
              SliverToBoxAdapter(
                child: SectionHeader('Just arrived', onMore: () => _openList(title: 'All products', sort: 'newest')),
              ),
              SliverToBoxAdapter(child: ProductGrid(_latest)),
              const SliverToBoxAdapter(child: SizedBox(height: 32)),
            ],
          ],
        ),
      ),
    );
  }

  Widget _header(BuildContext context) {
    final settings = context.watch<SettingsState>().settings;
    final logo = settings.logoUrl;
    return SafeArea(
      top: false,
      bottom: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 4),
        child: Column(
          children: [
            Row(
              children: [
                  SizedBox(
                  width: 40,
                  height: 40,
                  child: ClipOval(
                    child: logo != null && logo.isNotEmpty
                        ? NetImage(logo)
                        : Image.asset('assets/images/logo.png', fit: BoxFit.cover),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(settings.siteName, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, letterSpacing: -0.6)),
                      Text(settings.tagline, style: const TextStyle(fontSize: 12, color: AppColors.text2)),
                    ],
                  ),
                ),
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
  }

  Widget _comboStrip() => SizedBox(
        height: 292,
        child: ListView.separated(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          scrollDirection: Axis.horizontal,
          itemCount: _combos.length,
          separatorBuilder: (_, _) => const SizedBox(width: 12),
          itemBuilder: (_, i) => SizedBox(width: 168, child: ComboCard(_combos[i])),
        ),
      );

  Widget _hero() {
    final settings = context.watch<SettingsState>().settings;
    final banners = settings.banners;
    final height = settings.heroHeightPx.clamp(160, 280).toDouble();
    if (banners.isNotEmpty) {
      return Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
        child: SizedBox(
          height: height,
          child: PageView.builder(
            itemCount: banners.length,
            controller: PageController(viewportFraction: 1),
            itemBuilder: (_, i) {
              final b = banners[i];
              return ClipRRect(
                borderRadius: BorderRadius.circular(24),
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    NetImage(b.image),
                    if ((b.title ?? '').isNotEmpty || (b.subtitle ?? '').isNotEmpty)
                      Positioned(
                        left: 16,
                        right: 16,
                        bottom: 16,
                        child: Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: Colors.black.withValues(alpha: 0.55),
                            borderRadius: BorderRadius.circular(16),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if ((b.title ?? '').isNotEmpty)
                                Text(b.title!, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 18)),
                              if ((b.subtitle ?? '').isNotEmpty)
                                Text(b.subtitle!, style: const TextStyle(color: Colors.white70, fontSize: 13)),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              );
            },
          ),
        ),
      );
    }

    final hero = _featured.isNotEmpty ? _featured.first : null;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      child: Container(
        height: height,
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
                    Text(settings.tagline.toUpperCase(),
                        style: const TextStyle(color: AppColors.sky, fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 1.2)),
                    const SizedBox(height: 8),
                    Text('${settings.siteName}\nGenuine tech.',
                        style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w800, height: 1.1, letterSpacing: -0.8)),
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

  IconData _announcementIcon(String? key) => switch (key) {
        'truck' || 'shipping' => Icons.local_shipping_outlined,
        'shield' || 'verified' => Icons.verified_outlined,
        'phone' || 'call' => Icons.phone_outlined,
        'lock' || 'secure' || 'badge' => Icons.lock_outline_rounded,
        'headset' || 'support' => Icons.headset_mic_outlined,
        _ => Icons.check_circle_outline_rounded,
      };

  Widget _perks() {
    final settings = context.watch<SettingsState>().settings;
    final fromAdmin = settings.homePerks.take(4).map((p) => (_announcementIcon(p['icon']), p['title']!)).toList();
    final announcements = settings.announcements;
    final perks = fromAdmin.isNotEmpty
        ? fromAdmin
        : announcements.isNotEmpty
            ? announcements.take(3).map((a) => (_announcementIcon(a['icon']), a['text']!)).toList()
            : [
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
                padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 6),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.line),
                ),
                child: Column(children: [
                  Icon(icon, color: AppColors.brand, size: 20),
                  const SizedBox(height: 4),
                  Text(
                    label,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, height: 1.2),
                  ),
                ]),
              ),
            ),
        ],
      ),
    );
  }

  Widget _categoryStrip() {
    void scrollBy(double delta) {
      if (!_categoryScroll.hasClients) return;
      final next = (_categoryScroll.offset + delta).clamp(0.0, _categoryScroll.position.maxScrollExtent);
      _categoryScroll.animateTo(next, duration: const Duration(milliseconds: 280), curve: Curves.easeOut);
    }

    return Column(
      children: [
        SizedBox(
          height: 104,
          child: ListView.separated(
            controller: _categoryScroll,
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
        ),
        if (_categories.length > 4)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                IconButton(onPressed: () => scrollBy(-180), icon: const Icon(Icons.chevron_left_rounded)),
                IconButton(onPressed: () => scrollBy(180), icon: const Icon(Icons.chevron_right_rounded)),
              ],
            ),
          ),
      ],
    );
  }

  Widget _flashDeals() {
    final flash = context.watch<SettingsState>().settings.flashDeal;
    return Container(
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
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(flash.title, style: const TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w800)),
                      if (flash.subtitle.isNotEmpty)
                        Text(flash.subtitle, style: const TextStyle(color: Colors.white70, fontSize: 12)),
                    ],
                  ),
                ),
                if (flash.showCountdown) _Countdown(flash: flash),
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

  Widget _brands() {
    final brands = context.watch<SettingsState>().settings.brands;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SectionHeader('Shop by brands'),
        SizedBox(
          height: 92,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            scrollDirection: Axis.horizontal,
            itemCount: brands.length,
            separatorBuilder: (_, _) => const SizedBox(width: 10),
            itemBuilder: (_, i) {
              final b = brands[i];
              return GestureDetector(
                onTap: () => _openList(title: b['name'], brand: b['name']),
                child: Container(
                  width: 110,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppColors.line),
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      if ((b['logo'] ?? '').isNotEmpty)
                        SizedBox(height: 40, child: NetImage(b['logo'], fit: BoxFit.contain))
                      else
                        Text(b['name']!, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800)),
                      if ((b['logo'] ?? '').isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(b['name']!, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
                      ],
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

class _Countdown extends StatefulWidget {
  final FlashDealSettings flash;
  const _Countdown({required this.flash});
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
    final timing = widget.flash.countdown();
    if (!timing.show) return const SizedBox.shrink();
    String two(int n) => n.toString().padLeft(2, '0');
    final parts = [two(timing.left.inHours), two(timing.left.inMinutes % 60), two(timing.left.inSeconds % 60)];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Text(timing.label, style: const TextStyle(color: Colors.white70, fontSize: 10, fontWeight: FontWeight.w700)),
        const SizedBox(height: 4),
        Row(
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
        ),
      ],
    );
  }
}
