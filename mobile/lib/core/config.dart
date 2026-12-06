import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';

class AppConfig {
  /// Override at build time: flutter run --dart-define=API_URL=https://api.ebk.com
  static const _fromEnv = String.fromEnvironment('API_URL');

  static String get apiBase {
    if (_fromEnv.isNotEmpty) return '$_fromEnv/api';
    // The Android emulator reaches the host machine through 10.0.2.2.
    if (!kIsWeb && Platform.isAndroid) return 'http://10.0.2.2:5000/api';
    return 'http://localhost:5000/api';
  }

  static const freeDeliveryThreshold = 1500.0;
  static const deliveryFee = 30.0;
}
