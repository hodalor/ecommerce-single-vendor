import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
import '../services/api.dart';
import '../state/app_state.dart';

/// Pops with `true` once the user is signed in.
class AuthScreen extends StatefulWidget {
  final bool startOnRegister;
  const AuthScreen({super.key, this.startOnRegister = false});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _city = TextEditingController();
  final _street = TextEditingController();
  final _landmark = TextEditingController();
  final _password = TextEditingController();
  final _code = TextEditingController();
  String? _region;
  String? _town;
  String? _pendingPhone;
  late bool _register = widget.startOnRegister;
  bool _loading = false, _obscure = true;
  String? _error;

  @override
  void dispose() {
    for (final c in [_name, _email, _phone, _city, _street, _landmark, _password, _code]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _verify() async {
    final code = _code.text.trim();
    if (code.length != 6 || _pendingPhone == null) {
      setState(() => _error = 'Enter the 6-digit code');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await context.read<AuthState>().verifyPhone(_pendingPhone!, code);
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submit() async {
    if (_pendingPhone != null) return _verify();
    if (!_form.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    final auth = context.read<AuthState>();
    try {
      if (_register) {
        final city = _town == '__other__' ? _city.text.trim() : (_town ?? '');
        await auth.register({
          'name': _name.text.trim(),
          'email': _email.text.trim(),
          'phone': _phone.text.trim(),
          'password': _password.text,
          'region': _region ?? '',
          'city': city,
          'street': _street.text.trim(),
          'landmark': _landmark.text.trim(),
        });
      } else {
        await auth.login(_email.text.trim(), _password.text);
      }
      if (mounted) Navigator.of(context).pop(true);
    } on NeedsPhoneVerification catch (e) {
      setState(() => _pendingPhone = e.phone);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(backgroundColor: Colors.white),
      body: SafeArea(
        child: Form(
          key: _form,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
            children: [
              Center(child: ClipOval(child: Image.asset('assets/images/logo.png', width: 76, height: 76))),
              const SizedBox(height: 20),
              Text(
                _pendingPhone != null ? 'Check your phone' : (_register ? 'Create your account' : 'Welcome back'),
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800, letterSpacing: -0.6),
              ),
              const SizedBox(height: 6),
              Text(
                _pendingPhone != null ? 'Enter the 6-digit code we texted you.' : (_register ? 'Track orders and check out faster.' : 'Sign in to continue to EBK.'),
                textAlign: TextAlign.center,
                style: const TextStyle(color: AppColors.text2),
              ),
              const SizedBox(height: 28),
              if (_pendingPhone != null)
                TextFormField(
                  controller: _code,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: '6-digit code', prefixIcon: Icon(Icons.sms_outlined)),
                  onFieldSubmitted: (_) => _verify(),
                )
              else ...[
              if (_register) ...[
                TextFormField(
                  controller: _name,
                  textCapitalization: TextCapitalization.words,
                  decoration: const InputDecoration(labelText: 'Full name', prefixIcon: Icon(Icons.person_outline_rounded)),
                  validator: (v) => (v ?? '').trim().isEmpty ? 'Enter your name' : null,
                ),
                const SizedBox(height: 14),
              ],
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                autocorrect: false,
                decoration: InputDecoration(labelText: _register ? 'Email' : 'Email or phone', prefixIcon: const Icon(Icons.mail_outline_rounded)),
                validator: (v) {
                  final value = (v ?? '').trim();
                  if (_register) return value.contains('@') ? null : 'Enter a valid email';
                  return value.isEmpty ? 'Enter your email or phone' : null;
                },
              ),
              const SizedBox(height: 14),
              if (_register) ...[
                TextFormField(
                  controller: _phone,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Phone number', prefixIcon: Icon(Icons.phone_outlined)),
                  validator: (v) => (v ?? '').trim().length < 9 ? 'Enter your phone number' : null,
                ),
                const SizedBox(height: 14),
                Builder(builder: (context) {
                  final locations = context.watch<SettingsState>().settings.locations;
                  final towns = ((locations.cast<Map<String, dynamic>>().where((g) => g['region'] == _region).firstOrNull?['towns']) as List?)
                          ?.cast<String>() ??
                      const <String>[];
                  return Column(children: [
                    DropdownButtonFormField<String>(
                      initialValue: _region ?? '',
                      decoration: const InputDecoration(labelText: 'Region', prefixIcon: Icon(Icons.map_outlined)),
                      items: [
                        const DropdownMenuItem(value: '', child: Text('Select a region')),
                        ...locations.map((g) => DropdownMenuItem(value: '${g['region']}', child: Text('${g['region']}'))),
                      ],
                      onChanged: (v) => setState(() {
                        _region = (v == null || v.isEmpty) ? null : v;
                        _town = null;
                      }),
                      validator: (v) => (v == null || v.isEmpty) ? 'Choose your region' : null,
                    ),
                    const SizedBox(height: 14),
                    DropdownButtonFormField<String>(
                      initialValue: _town ?? '',
                      decoration: const InputDecoration(labelText: 'Town', prefixIcon: Icon(Icons.location_city_outlined)),
                      items: [
                        const DropdownMenuItem(value: '', child: Text('Select a town')),
                        ...towns.map((t) => DropdownMenuItem(value: t, child: Text(t))),
                        const DropdownMenuItem(value: '__other__', child: Text('Other — my town is not listed')),
                      ],
                      onChanged: (v) => setState(() => _town = (v == null || v.isEmpty) ? null : v),
                      validator: (v) => (v == null || v.isEmpty) ? 'Choose your town' : null,
                    ),
                    if (_town == '__other__') ...[
                      const SizedBox(height: 14),
                      TextFormField(
                        controller: _city,
                        textCapitalization: TextCapitalization.words,
                        decoration: const InputDecoration(labelText: 'Type your town'),
                        validator: (v) => (v ?? '').trim().isEmpty ? 'Type your town' : null,
                      ),
                    ],
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _street,
                      decoration: const InputDecoration(labelText: 'Street address (optional)', prefixIcon: Icon(Icons.home_outlined)),
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _landmark,
                      decoration: const InputDecoration(labelText: 'Landmark (optional)'),
                    ),
                  ]);
                }),
                const SizedBox(height: 14),
              ],
              if (_pendingPhone == null)
              TextFormField(
                controller: _password,
                obscureText: _obscure,
                decoration: InputDecoration(
                  labelText: 'Password',
                  prefixIcon: const Icon(Icons.lock_outline_rounded),
                  suffixIcon: IconButton(
                    icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                    onPressed: () => setState(() => _obscure = !_obscure),
                  ),
                ),
                validator: (v) => (v ?? '').length < 6 ? 'At least 6 characters' : null,
                onFieldSubmitted: (_) => _submit(),
              ),
              ],
              if (_error != null) ...[
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(color: const Color(0xFFFFF1F1), borderRadius: BorderRadius.circular(12)),
                  child: Text(_error!, style: const TextStyle(color: Color(0xFFB42318))),
                ),
              ],
              const SizedBox(height: 22),
              FilledButton(
                onPressed: _loading ? null : _submit,
                child: _loading
                    ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                    : Text(_pendingPhone != null ? 'Verify phone' : (_register ? 'Create account' : 'Sign in')),
              ),
              const SizedBox(height: 14),
              if (_pendingPhone == null)
              TextButton(
                onPressed: () => setState(() {
                  _register = !_register;
                  _error = null;
                }),
                child: Text(
                  _register ? 'Already have an account? Sign in' : 'New to EBK? Create an account',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
