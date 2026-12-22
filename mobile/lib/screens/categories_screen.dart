import 'package:flutter/material.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import 'product_list_screen.dart';

class CategoriesScreen extends StatefulWidget {
  final String? parentId;
  final String? parentName;
  final String? parentSlug;

  const CategoriesScreen({super.key, this.parentId, this.parentName, this.parentSlug});

  @override
  State<CategoriesScreen> createState() => _CategoriesScreenState();
}

class _CategoriesScreenState extends State<CategoriesScreen> {
  late Future<List<Category>> _future = Api.instance.categories();

  void _open(Category category, List<Category> all) {
    final children = childCategories(all, category.id);
    if (children.isNotEmpty) {
      Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => CategoriesScreen(parentId: category.id, parentName: category.name, parentSlug: category.slug),
      ));
      return;
    }
    Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => ProductListScreen(title: category.name, category: category.slug)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final nested = widget.parentId != null;
    return Scaffold(
      appBar: AppBar(title: Text(widget.parentName ?? 'Categories')),
      body: FutureBuilder<List<Category>>(
        future: _future,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
          if (snap.hasError) {
            return EmptyState(
              icon: Icons.wifi_off_rounded,
              title: 'Couldn\'t load categories',
              text: '${snap.error}',
              action: SizedBox(
                width: 160,
                child: FilledButton(
                  onPressed: () => setState(() => _future = Api.instance.categories()),
                  child: const Text('Try again'),
                ),
              ),
            );
          }
          final all = snap.data!;
          final cats = nested ? childCategories(all, widget.parentId!) : topCategories(all);
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (nested)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: FilledButton.tonal(
                    onPressed: () => Navigator.of(context).push(MaterialPageRoute(
                      builder: (_) => ProductListScreen(title: widget.parentName!, category: widget.parentSlug),
                    )),
                    child: Text('All ${widget.parentName}'),
                  ),
                ),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  childAspectRatio: 0.92,
                ),
                itemCount: cats.length,
                itemBuilder: (_, i) {
                  final c = cats[i];
                  final kids = childCategories(all, c.id).length;
                  return GestureDetector(
                    onTap: () => _open(c, all),
                    child: Container(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: AppColors.line),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(child: SizedBox(width: double.infinity, child: NetImage(c.image))),
                          Padding(
                            padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
                            child: Row(
                              children: [
                                Icon(categoryIcon(c.icon), size: 18, color: AppColors.brand),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(c.name,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                                      Text(
                                        kids > 0 ? '$kids subcategor${kids == 1 ? 'y' : 'ies'}' : '${c.productCount} items',
                                        style: const TextStyle(color: AppColors.text3, fontSize: 12),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ],
          );
        },
      ),
    );
  }
}
