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
  final _street = TextEditingController();
  final _landmark = TextEditingController();
  final _password = TextEditingController();
  final _code = TextEditingController();
  String? _region;
  String? _town;
  String? _pendingTarget;
  String _pendingChannel = 'phone';
  String? _signupToken;
  int _step = 0;
  bool _useEmail = false;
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
    if (code.length != 6 || _pendingTarget == null) {
      setState(() => _error = 'Enter the 6-digit code');
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final confirmed = await context.read<AuthState>().confirmSignup(_pendingChannel == 'email'
          ? {'channel': 'email', 'email': _pendingTarget, 'code': code}
          : {'channel': 'phone', 'phone': _pendingTarget, 'code': code});
      setState(() {
        _signupToken = '${confirmed['signupToken']}';
        _step = 2;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submit() async {
    if (_register && _step == 1) return _verify();
    if (!_form.currentState!.validate()) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    final auth = context.read<AuthState>();
    try {
      if (_register && _step == 0) {
        final started = await auth.startSignup(_useEmail
            ? {'channel': 'email', 'email': _email.text.trim()}
            : {'channel': 'phone', 'phone': _phone.text.trim()});
        setState(() {
          _pendingChannel = '${started['channel'] ?? (_useEmail ? 'email' : 'phone')}';
          _pendingTarget = '${started['phone'] ?? started['email'] ?? ''}';
          _step = 1;
        });
      } else if (_register) {
        final city = _town == '__other__' ? _city.text.trim() : (_town ?? '');
        await auth.register({
          'signupToken': _signupToken,
          'name': _name.text.trim(),
          'password': _password.text,
          'region': _region ?? '',
          'city': city,
          'street': _street.text.trim(),
          'landmark': _landmark.text.trim(),
        });
        if (mounted) Navigator.of(context).pop(true);
      } else {
        await auth.login(_email.text.trim(), _password.text);
        if (mounted) Navigator.of(context).pop(true);
      }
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
                _register && _step == 1
                    ? (_pendingChannel == 'email' ? 'Check your email' : 'Check your phone')
                    : _register && _step == 2
                        ? 'Finish your account'
                        : (_register ? 'Create your account' : 'Welcome back'),
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800, letterSpacing: -0.6),
              ),
              const SizedBox(height: 6),
              Text(
                _register && _step == 1
                    ? 'Enter the 6-digit code sent to $_pendingTarget.'
                    : _register && _step == 2
                        ? 'Tell us where to deliver and choose a password.'
                        : (_register
                            ? (_useEmail ? 'Use your email. It only takes a minute.' : 'Use your phone number. It only takes a minute.')
                            : 'Sign in to continue to EBK.'),
                textAlign: TextAlign.center,
                style: const TextStyle(color: AppColors.text2),
              ),
              const SizedBox(height: 28),
              if (_register && _step == 1)
                TextFormField(
                  controller: _code,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: '6-digit code', prefixIcon: Icon(Icons.sms_outlined)),
                  onFieldSubmitted: (_) => _verify(),
                )
              else ...[
              if (_register && _step == 2) ...[
                TextFormField(
                  controller: _name,
                  textCapitalization: TextCapitalization.words,
                  decoration: const InputDecoration(labelText: 'Full name', prefixIcon: Icon(Icons.person_outline_rounded)),
                  validator: (v) => (v ?? '').trim().isEmpty ? 'Enter your name' : null,
                ),
                const SizedBox(height: 14),
              ],
              if (!_register)
                TextFormField(
                  controller: _email,
                  autocorrect: false,
                  decoration: const InputDecoration(labelText: 'Email or phone', prefixIcon: Icon(Icons.person_outline_rounded)),
                  validator: (v) => (v ?? '').trim().isEmpty ? 'Enter your email or phone' : null,
                )
              else if (_step == 0 && _useEmail)
                TextFormField(
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  autocorrect: false,
                  decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.mail_outline_rounded)),
                  validator: (v) => (v ?? '').contains('@') ? null : 'Enter a valid email',
                )
              else if (_step == 0)
                TextFormField(
                  controller: _phone,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Phone number', prefixIcon: Icon(Icons.phone_outlined)),
                  validator: (v) => (v ?? '').trim().length < 9 ? 'Enter your phone number' : null,
                ),
              if (_register && _step == 0)
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton(
                    onPressed: () => setState(() {
                      _useEmail = !_useEmail;
                      _error = null;
                    }),
                    child: Text(_useEmail ? 'Register with phone instead' : 'Register with email instead'),
                  ),
                ),
              const SizedBox(height: 14),
              if (_register && _step == 2) ...[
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
              if (!_register || _step == 2)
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
                    : Text(_register && _step == 1
                        ? (_pendingChannel == 'email' ? 'Verify email' : 'Verify phone')
                        : _register && _step == 0
                            ? 'Continue'
                            : (_register ? 'Create account' : 'Sign in')),
              ),
              const SizedBox(height: 14),
              if (_register && _step == 1)
                TextButton(
                  onPressed: _loading
                      ? null
                      : () => context.read<AuthState>().resendCode(_pendingChannel == 'email'
                          ? {'channel': 'email', 'email': _pendingTarget}
                          : {'channel': 'phone', 'phone': _pendingTarget}).catchError((e) => setState(() => _error = e.toString())),
                  child: const Text('Send the code again'),
                ),
              if (_step == 0)
              TextButton(
                onPressed: () => setState(() {
                  _register = !_register;
                  _step = 0;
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
