import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../screens/product_detail_screen.dart';
import '../state/app_state.dart';

class RollingCartIcon extends StatefulWidget {
  final double size;
  final Color? color;
  const RollingCartIcon({super.key, this.size = 20, this.color});

  @override
  State<RollingCartIcon> createState() => _RollingCartIconState();
}

class _RollingCartIconState extends State<RollingCartIcon> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400))..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _c,
      builder: (_, child) => Transform.translate(offset: Offset((_c.value - 0.5) * 6, 0), child: child),
      child: Icon(Icons.shopping_cart_outlined, size: widget.size, color: widget.color),
    );
  }
}

class NetImage extends StatelessWidget {
  final String? url;
  final BoxFit fit;
  const NetImage(this.url, {super.key, this.fit = BoxFit.cover});

  @override
  Widget build(BuildContext context) {
    final placeholder = Container(
      color: const Color(0xFFF1F4F9),
      alignment: Alignment.center,
      child: const Icon(Icons.image_outlined, color: AppColors.text3),
    );
    if (url == null || url!.isEmpty) return placeholder;
    return CachedNetworkImage(
      imageUrl: url!,
      fit: fit,
      placeholder: (_, _) => Container(color: const Color(0xFFF1F4F9)),
      errorWidget: (_, _, _) => placeholder,
    );
  }
}

IconData categoryIcon(String? name) => switch (name) {
      'smartphone' => Icons.smartphone_rounded,
      'laptop' => Icons.laptop_mac_rounded,
      'tv' => Icons.tv_rounded,
      'watch' => Icons.watch_rounded,
      'gamepad' => Icons.sports_esports_rounded,
      'headphones' => Icons.headphones_rounded,
      'camera' => Icons.photo_camera_rounded,
      'home' => Icons.home_rounded,
      _ => Icons.category_rounded,
    };

class Pill extends StatelessWidget {
  final String label;
  final Color bg, fg;
  const Pill(this.label, {super.key, this.bg = AppColors.brand50, this.fg = AppColors.brandDark});

  factory Pill.status(String status) {
    final (bg, fg) = switch (status) {
      'pending' || 'unpaid' => (const Color(0xFFFFF6E5), const Color(0xFFB4610A)),
      'shipped' => (const Color(0xFFF0EBFF), const Color(0xFF5B3CC4)),
      'delivered' || 'paid' => (const Color(0xFFE7F8EE), const Color(0xFF0E7A3D)),
      'cancelled' || 'refunded' => (const Color(0xFFFDECEC), const Color(0xFFB42318)),
      _ => (AppColors.brand50, AppColors.brandDark),
    };
    return Pill(statusLabels[status] ?? status, bg: bg, fg: fg);
  }

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
        child: Text(label, style: TextStyle(color: fg, fontSize: 12, fontWeight: FontWeight.w700)),
      );
}

class SectionHeader extends StatelessWidget {
  final String title;
  final String? subtitle;
  final VoidCallback? onMore;
  const SectionHeader(this.title, {super.key, this.subtitle, this.onMore});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 28, 12, 14),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, letterSpacing: -0.4)),
                  if (subtitle != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 2),
                      child: Text(subtitle!, style: const TextStyle(color: AppColors.text2, fontSize: 13)),
                    ),
                ],
              ),
            ),
            if (onMore != null)
              TextButton(
                onPressed: onMore,
                child: const Row(children: [
                  Text('See all', style: TextStyle(fontWeight: FontWeight.w700)),
                  SizedBox(width: 2),
                  Icon(Icons.arrow_forward_rounded, size: 16),
                ]),
              ),
          ],
        ),
      );
}

class ProductCard extends StatelessWidget {
  final Product product;
  const ProductCard(this.product, {super.key});

  @override
  Widget build(BuildContext context) {
    final p = product;
    return GestureDetector(
      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductDetailScreen(slug: p.slug))),
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: AppColors.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AspectRatio(
              aspectRatio: 1,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Hero(tag: 'p-${p.id}', child: NetImage(p.image)),
                  if (p.discountPercent > 0)
                    Positioned(
                      top: 10,
                      left: 10,
                      child: Pill('-${p.discountPercent}%', bg: AppColors.danger, fg: Colors.white),
                    ),
                ],
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 10, 10, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      (p.brand ?? '').toUpperCase(),
                      style: const TextStyle(fontSize: 11, color: AppColors.brand, fontWeight: FontWeight.w800, letterSpacing: 0.6),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      p.name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5, height: 1.3),
                    ),
                    const Spacer(),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (p.compareAtPrice != null && p.compareAtPrice! > p.price)
                                Text(
                                  formatPrice(p.compareAtPrice),
                                  style: const TextStyle(fontSize: 11, color: AppColors.danger, decoration: TextDecoration.lineThrough),
                                ),
                              FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: Alignment.centerLeft,
                                child: Text(formatPrice(p.price), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15, color: AppColors.success)),
                              ),
                            ],
                          ),
                        ),
                        Material(
                          color: p.inStock ? AppColors.ink : AppColors.line,
                          borderRadius: BorderRadius.circular(11),
                          child: InkWell(
                            borderRadius: BorderRadius.circular(11),
                            onTap: p.inStock
                                ? () {
                                    context.read<CartState>().add(p);
                                    showAddedSnack(context, p.name);
                                  }
                                : null,
                            child: const SizedBox(
                              width: 36,
                              height: 36,
                              child: RollingCartIcon(size: 18, color: Colors.white),
                            ),
                          ),
                        ),
                      ],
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
}

class ComboCard extends StatelessWidget {
  final Combo combo;
  const ComboCard(this.combo, {super.key});

  @override
  Widget build(BuildContext context) {
    final c = combo;
    final parts = c.items
        .map((i) => (i['product'] is Map ? i['product']['name'] : null) ?? 'Item')
        .whereType<String>()
        .take(2)
        .join(' + ');
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AspectRatio(
            aspectRatio: 1,
            child: Stack(
              fit: StackFit.expand,
              children: [
                NetImage(c.image),
                if (c.savings > 0)
                  Positioned(
                    top: 10,
                    left: 10,
                    child: Pill('Save ${formatPrice(c.savings)}', bg: AppColors.danger, fg: Colors.white),
                  ),
              ],
            ),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(12, 10, 10, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('COMBO',
                      style: TextStyle(fontSize: 11, color: AppColors.brand, fontWeight: FontWeight.w800, letterSpacing: 0.6)),
                  const SizedBox(height: 3),
                  Text(c.name, maxLines: 2, overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5, height: 1.3)),
                  if (parts.isNotEmpty)
                    Text(parts, maxLines: 1, overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 11, color: AppColors.text3)),
                  const Spacer(),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            if (c.regularPrice > c.price)
                              Text(formatPrice(c.regularPrice),
                                  style: const TextStyle(fontSize: 11, color: AppColors.danger, decoration: TextDecoration.lineThrough)),
                            FittedBox(
                              fit: BoxFit.scaleDown,
                              alignment: Alignment.centerLeft,
                              child: Text(formatPrice(c.price), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15, color: AppColors.success)),
                            ),
                          ],
                        ),
                      ),
                      Material(
                        color: AppColors.ink,
                        borderRadius: BorderRadius.circular(11),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(11),
                          onTap: () {
                            context.read<CartState>().addCombo(c);
                            showAddedSnack(context, c.name);
                          },
                          child: const SizedBox(
                            width: 36,
                            height: 36,
                            child: RollingCartIcon(size: 18, color: Colors.white),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

void showAddedSnack(BuildContext context, String name) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      content: Row(children: [
        const Icon(Icons.check_circle_rounded, color: Color(0xFF4ADE80), size: 20),
        const SizedBox(width: 10),
        Expanded(child: Text('$name added to cart', maxLines: 1, overflow: TextOverflow.ellipsis)),
      ]),
      duration: const Duration(seconds: 2),
    ));
}

class ProductGrid extends StatelessWidget {
  final List<Product> products;
  const ProductGrid(this.products, {super.key});

  @override
  Widget build(BuildContext context) => GridView.builder(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          childAspectRatio: 0.58,
        ),
        itemCount: products.length,
        itemBuilder: (_, i) => ProductCard(products[i]),
      );
}

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? text;
  final Widget? action;
  const EmptyState({super.key, required this.icon, required this.title, this.text, this.action});

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                decoration: const BoxDecoration(color: AppColors.brand50, shape: BoxShape.circle),
                child: Icon(icon, size: 38, color: AppColors.brand),
              ),
              const SizedBox(height: 18),
              Text(title, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800), textAlign: TextAlign.center),
              if (text != null) ...[
                const SizedBox(height: 6),
                Text(text!, style: const TextStyle(color: AppColors.text2), textAlign: TextAlign.center),
              ],
              if (action != null) ...[const SizedBox(height: 20), action!],
            ],
          ),
        ),
      );
}
