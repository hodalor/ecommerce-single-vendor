import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../state/app_state.dart';
import '../widgets/common.dart';
import 'product_detail_screen.dart';
import 'product_list_screen.dart';
import 'promotions_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _categoryScroll = ScrollController();
  final _search = TextEditingController();
  Timer? _searchDebounce;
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
    _searchDebounce?.cancel();
    _search.dispose();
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
        _categories = topCategories(c);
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
              if (context.watch<SettingsState>().settings.maintenanceMode)
                SliverToBoxAdapter(child: _maintenance()),
              SliverToBoxAdapter(child: _hero()),
              SliverToBoxAdapter(child: _homePromos()),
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
              controller: _search,
              textInputAction: TextInputAction.search,
              onChanged: (value) {
                _searchDebounce?.cancel();
                _searchDebounce = Timer(const Duration(milliseconds: 280), () {
                  final q = value.trim();
                  if (q.isEmpty || !mounted) return;
                  _openList(title: 'Results for "$q"', q: q);
                  _search.clear();
                });
              },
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

  Widget _maintenance() {
    final message = context.watch<SettingsState>().settings.maintenanceMessage;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: const Color(0xFFFFF4E5), borderRadius: BorderRadius.circular(12)),
        child: Text(message?.trim().isNotEmpty == true ? message! : 'The store is temporarily closed.'),
      ),
    );
  }

  Widget _hero() {
    final settings = context.watch<SettingsState>().settings;
    if (settings.banners.isEmpty) return const SizedBox.shrink();
    return _HeroCarousel(
      banners: settings.banners,
      intervalMs: settings.heroIntervalMs,
      onOpen: _openLink,
    );
  }

  Widget _homePromos() {
    final promos = context.watch<SettingsState>().settings.homePromos;
    if (promos.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: Row(
        children: [
          for (var i = 0; i < promos.length; i++) ...[
            if (i > 0) const SizedBox(width: 10),
            Expanded(child: _promoCard(promos[i])),
          ],
        ],
      ),
    );
  }

  Widget _promoCard(Map<String, String> promo) {
    final light = promo['tone'] == 'light';
    return Material(
      color: light ? Colors.white : AppColors.brand,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () => _openLink(promo['link']),
        child: Container(
          constraints: const BoxConstraints(minHeight: 82),
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: light ? Border.all(color: AppColors.line) : null,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if ((promo['eyebrow'] ?? '').isNotEmpty)
                Text(
                  promo['eyebrow']!,
                  style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, letterSpacing: 0.4, color: light ? const Color(0xFFB42318) : const Color(0xFFCFE2FF)),
                ),
              Text(
                promo['title']!,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, height: 1.15, color: light ? AppColors.ink : Colors.white),
              ),
              const SizedBox(height: 4),
              Text(
                '${promo['cta'] ?? 'Explore'} →',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: light ? AppColors.brand : const Color(0xFFCFE2FF)),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openLink(String? link) {
    final raw = (link ?? '').trim();
    if (raw.isEmpty) return;
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      launchUrl(Uri.parse(raw), mode: LaunchMode.externalApplication);
      return;
    }
    final uri = Uri.parse(raw.startsWith('/') ? raw : '/$raw');
    final parts = uri.pathSegments;
    if (parts.length >= 2 && parts.first == 'p') {
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductDetailScreen(slug: parts[1])));
      return;
    }
    if (parts.length >= 2 && parts.first == 'c') {
      _openList(title: parts[1], category: parts[1]);
      return;
    }
    if (uri.path == '/promotions') {
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => const PromotionsScreen()));
      return;
    }
    _openList(
      title: uri.queryParameters['flash'] == 'true'
          ? 'Flash deals'
          : uri.queryParameters['featured'] == 'true'
              ? 'Featured picks'
              : 'Shop',
      q: uri.queryParameters['q'],
      flash: uri.queryParameters['flash'] == 'true' ? true : null,
      featured: uri.queryParameters['featured'] == 'true' ? true : null,
      sort: uri.queryParameters['sort'],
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

class _HeroCarousel extends StatefulWidget {
  final List<HeroBanner> banners;
  final int intervalMs;
  final void Function(String? link) onOpen;
  const _HeroCarousel({required this.banners, required this.intervalMs, required this.onOpen});

  @override
  State<_HeroCarousel> createState() => _HeroCarouselState();
}

class _HeroCarouselState extends State<_HeroCarousel> {
  final _pages = PageController();
  Timer? _timer;
  int _index = 0;

  @override
  void initState() {
    super.initState();
    _arm();
  }

  @override
  void didUpdateWidget(covariant _HeroCarousel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.banners.length != widget.banners.length || oldWidget.intervalMs != widget.intervalMs) {
      _index = 0;
      if (_pages.hasClients) _pages.jumpToPage(0);
      _arm();
    }
  }

  void _arm() {
    _timer?.cancel();
    if (widget.banners.length < 2) return;
    _timer = Timer.periodic(Duration(milliseconds: widget.intervalMs), (_) {
      if (!mounted || !_pages.hasClients) return;
      final next = (_index + 1) % widget.banners.length;
      _pages.animateToPage(next, duration: const Duration(milliseconds: 420), curve: Curves.easeOut);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _pages.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final banners = widget.banners;
    final banner = banners[_index.clamp(0, banners.length - 1)];
    final phone = banner.imageMobile.isNotEmpty;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: AnimatedSize(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOut,
          child: AspectRatio(
            aspectRatio: phone ? 1080 / 540 : 1920 / 550,
            child: ColoredBox(
              color: const Color(0xFFEEF2F6),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  PageView.builder(
                    controller: _pages,
                    itemCount: banners.length,
                    onPageChanged: (i) => setState(() => _index = i),
                    itemBuilder: (_, i) {
                      final slide = banners[i];
                      return GestureDetector(
                        onTap: () => widget.onOpen(slide.link),
                        child: NetImage(slide.phoneImage, fit: BoxFit.contain),
                      );
                    },
                  ),
                  if (banners.length > 1)
                    Positioned(
                      left: 0,
                      right: 0,
                      bottom: 8,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          for (var i = 0; i < banners.length; i++)
                            AnimatedContainer(
                              duration: const Duration(milliseconds: 180),
                              width: i == _index ? 16 : 7,
                              height: 7,
                              margin: const EdgeInsets.symmetric(horizontal: 3),
                              decoration: BoxDecoration(
                                color: i == _index ? const Color(0xFF111827) : const Color(0x47111827),
                                borderRadius: BorderRadius.circular(99),
                              ),
                            ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
