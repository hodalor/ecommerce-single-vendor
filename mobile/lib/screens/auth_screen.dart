import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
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
  final _password = TextEditingController();
  String? _zone;
  late bool _register = widget.startOnRegister;
  bool _loading = false, _obscure = true;
  String? _error;

  @override
  void dispose() {
    for (final c in [_name, _email, _phone, _city, _password]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    final auth = context.read<AuthState>();
    try {
      if (_register) {
        final zones = context.read<SettingsState>().settings.deliveryZones;
        final city = zones.isNotEmpty ? (_zone ?? '') : _city.text.trim();
        await auth.register({
          'name': _name.text.trim(),
          'email': _email.text.trim(),
          'phone': _phone.text.trim(),
          'password': _password.text,
          if (city.isNotEmpty) 'city': city,
        });
      } else {
        await auth.login(_email.text.trim(), _password.text);
      }
      if (mounted) Navigator.of(context).pop(true);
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
                _register ? 'Create your account' : 'Welcome back',
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800, letterSpacing: -0.6),
              ),
              const SizedBox(height: 6),
              Text(
                _register ? 'Track orders and check out faster.' : 'Sign in to continue to EBK.',
                textAlign: TextAlign.center,
                style: const TextStyle(color: AppColors.text2),
              ),
              const SizedBox(height: 28),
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
                decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.mail_outline_rounded)),
                validator: (v) => (v ?? '').contains('@') ? null : 'Enter a valid email',
              ),
              const SizedBox(height: 14),
              if (_register) ...[
                TextFormField(
                  controller: _phone,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Phone number', prefixIcon: Icon(Icons.phone_outlined)),
                ),
                const SizedBox(height: 14),
                Builder(builder: (context) {
                  final zones = context.watch<SettingsState>().settings.deliveryZones;
                  if (zones.isEmpty) {
                    return TextFormField(
                      controller: _city,
                      textCapitalization: TextCapitalization.words,
                      decoration: const InputDecoration(labelText: 'City', prefixIcon: Icon(Icons.location_city_outlined)),
                      validator: (v) => (v ?? '').trim().isEmpty ? 'Enter your city' : null,
                    );
                  }
                  return DropdownButtonFormField<String>(
                    initialValue: _zone ?? '',
                    decoration: const InputDecoration(labelText: 'City we deliver to', prefixIcon: Icon(Icons.location_city_outlined)),
                    items: [
                      const DropdownMenuItem(value: '', child: Text('Select a city')),
                      ...zones.map((z) => DropdownMenuItem(
                            value: z['city'],
                            child: Text('${z['city']} · ${z['mode'] == 'free' ? 'Free delivery' : 'Paid delivery'}'),
                          )),
                    ],
                    onChanged: (v) => setState(() => _zone = (v == null || v.isEmpty) ? null : v),
                    validator: (v) => (v == null || v.isEmpty) ? 'Choose a city we deliver to' : null,
                  );
                }),
                const SizedBox(height: 14),
              ],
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
                    : Text(_register ? 'Create account' : 'Sign in'),
              ),
              const SizedBox(height: 14),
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
