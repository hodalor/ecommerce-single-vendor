import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import 'core/theme.dart';
import 'screens/shell.dart';
import 'state/app_state.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.dark,
  ));

  final auth = AuthState();
  final cart = CartState();
  final settings = SettingsState();
  await Future.wait([auth.bootstrap(), cart.load(), settings.load()]);

  runApp(MultiProvider(
    providers: [
      ChangeNotifierProvider.value(value: auth),
      ChangeNotifierProvider.value(value: cart),
      ChangeNotifierProvider.value(value: settings),
    ],
    child: const EbkApp(),
  ));
}

class EbkApp extends StatelessWidget {
  const EbkApp({super.key});

  @override
  Widget build(BuildContext context) {
    final site = context.watch<SettingsState>().settings.siteName;
    return MaterialApp(
      title: site,
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      home: const Shell(),
    );
  }
}
