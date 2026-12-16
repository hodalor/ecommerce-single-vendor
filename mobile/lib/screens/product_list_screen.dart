import 'package:flutter/material.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';

class ProductListScreen extends StatefulWidget {
  final String? title, query, category, brand, sort;
  final bool? flash, featured;
  const ProductListScreen({
    super.key,
    this.title,
    this.query,
    this.category,
    this.brand,
    this.sort,
    this.flash,
    this.featured,
  });

  @override
  State<ProductListScreen> createState() => _ProductListScreenState();
}

class _ProductListScreenState extends State<ProductListScreen> {
  static const _sorts = {
    'newest': 'Newest',
    'featured': 'Featured first',
    'popular': 'Best selling',
    'price_asc': 'Price: low to high',
    'price_desc': 'Price: high to low',
  };

  final _scroll = ScrollController();
  final List<Product> _items = [];
  late String _sort = widget.sort ?? (widget.featured == true || widget.category != null ? 'featured' : 'newest');
  int _page = 1, _pages = 1, _total = 0;
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load(reset: true);
    _scroll.addListener(() {
      if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 400 && !_loading && _page < _pages) {
        _page++;
        _load();
      }
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load({bool reset = false}) async {
    if (reset) {
      _page = 1;
      _items.clear();
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final r = await Api.instance.products(
        q: widget.query,
        category: widget.category,
        brand: widget.brand,
        flash: widget.flash,
        featured: widget.featured,
        sort: _sort,
        page: _page,
      );
      setState(() {
        _items.addAll(r.products);
        _pages = r.pages;
        _total = r.total;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _pickSort() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (_) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Padding(
              padding: EdgeInsets.all(20),
              child: Text('Sort by', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            ),
            for (final e in _sorts.entries)
              ListTile(
                title: Text(e.value, style: TextStyle(fontWeight: e.key == _sort ? FontWeight.w700 : FontWeight.w500)),
                trailing: e.key == _sort ? const Icon(Icons.check_rounded, color: AppColors.brand) : null,
                onTap: () {
                  Navigator.pop(context);
                  setState(() => _sort = e.key);
                  _load(reset: true);
                },
              ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.title ?? 'Products')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 12, 8),
            child: Row(
              children: [
                Text(_loading && _items.isEmpty ? 'Loading…' : '$_total products',
                    style: const TextStyle(color: AppColors.text2, fontWeight: FontWeight.w500)),
                const Spacer(),
                TextButton.icon(
                  onPressed: _pickSort,
                  icon: const Icon(Icons.swap_vert_rounded, size: 18),
                  label: Text(_sorts[_sort]!, style: const TextStyle(fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
          Expanded(child: _body()),
        ],
      ),
    );
  }

  Widget _body() {
    if (_error != null && _items.isEmpty) {
      return EmptyState(
        icon: Icons.wifi_off_rounded,
        title: 'Something went wrong',
        text: _error,
        action: SizedBox(width: 160, child: FilledButton(onPressed: () => _load(reset: true), child: const Text('Retry'))),
      );
    }
    if (_items.isEmpty && _loading) return const Center(child: CircularProgressIndicator());
    if (_items.isEmpty) {
      return const EmptyState(icon: Icons.search_off_rounded, title: 'No products found', text: 'Try a different search.');
    }
    return RefreshIndicator(
      onRefresh: () => _load(reset: true),
      child: GridView.builder(
        controller: _scroll,
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          childAspectRatio: 0.58,
        ),
        itemCount: _items.length,
        itemBuilder: (_, i) => ProductCard(_items[i]),
      ),
    );
  }
}
