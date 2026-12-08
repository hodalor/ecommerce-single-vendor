import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';

class AppConfig {
  /// Production Cloud Run API (override with --dart-define=API_URL=https://…).
  static const productionApiUrl =
      'https://ecommerce-single-vendor-785022026457.europe-west1.run.app';

  /// Override at build time: flutter build apk --dart-define=API_URL=https://api.ebk.com
  static const _fromEnv = String.fromEnvironment('API_URL');

  /// Use local backend when developing (emulator → host). Release builds use Cloud Run.
  static const _useLocal = bool.fromEnvironment('USE_LOCAL_API', defaultValue: false);

  static String get apiBase {
    final origin = _fromEnv.isNotEmpty ? _fromEnv : productionApiUrl;
    if (_useLocal) {
      if (!kIsWeb && Platform.isAndroid) return 'http://10.0.2.2:5000/api';
      return 'http://localhost:5000/api';
    }
    return '${origin.replaceAll(RegExp(r'/+$'), '')}/api';
  }

  static const freeDeliveryThreshold = 1500.0;
  static const deliveryFee = 30.0;
}
