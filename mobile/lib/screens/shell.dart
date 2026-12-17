import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../widgets/common.dart';
import 'account_screen.dart';
import 'cart_screen.dart';
import 'categories_screen.dart';
import '../widgets/contact_bar.dart';
import '../widgets/support_sheet.dart';
import 'home_screen.dart';
import 'shops_screen.dart';

class Shell extends StatefulWidget {
  const Shell({super.key});

  static void goToTab(BuildContext context, int index) =>
      context.findAncestorStateOfType<_ShellState>()?.setTab(index);

  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  int _index = 0;

  void setTab(int i) => setState(() => _index = i);

  @override
  Widget build(BuildContext context) {
    final count = context.watch<CartState>().count;
    return Scaffold(
      body: Column(
        children: [
          const ContactBar(),
          Expanded(
            child: IndexedStack(
              index: _index,
              children: const [HomeScreen(), CategoriesScreen(), ShopsScreen(), CartScreen(), AccountScreen()],
            ),
          ),
        ],
      ),
      // Hide on cart so the button never covers the total / checkout bar.
      floatingActionButton: _index == 3 ? null : const SupportFab(),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(border: Border(top: BorderSide(color: Color(0xFFE6EAF1)))),
        child: NavigationBar(
          selectedIndex: _index,
          onDestinationSelected: setTab,
          height: 68,
          destinations: [
            const NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home_rounded), label: 'Home'),
            const NavigationDestination(
                icon: Icon(Icons.grid_view_outlined), selectedIcon: Icon(Icons.grid_view_rounded), label: 'Categories'),
            const NavigationDestination(
                icon: Icon(Icons.map_outlined), selectedIcon: Icon(Icons.map_rounded), label: 'Shops'),
            NavigationDestination(
              icon: Badge(isLabelVisible: count > 0, label: Text('$count'), child: const RollingCartIcon(size: 24)),
              selectedIcon: Badge(isLabelVisible: count > 0, label: Text('$count'), child: const Icon(Icons.shopping_cart_rounded)),
              label: 'Cart',
            ),
            const NavigationDestination(icon: Icon(Icons.person_outline_rounded), selectedIcon: Icon(Icons.person_rounded), label: 'Account'),
          ],
        ),
      ),
    );
  }
}
