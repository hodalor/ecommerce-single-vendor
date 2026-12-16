import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/theme.dart';
import '../services/api.dart';
import '../state/app_state.dart';

class SupportFab extends StatelessWidget {
  const SupportFab({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        GestureDetector(
          onTap: () => showSupportSheet(context),
          child: Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(color: const Color(0xFF146C43), borderRadius: BorderRadius.circular(12)),
            child: const Text('Need help?', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 13)),
          ),
        ),
        FloatingActionButton(
          backgroundColor: const Color(0xFF146C43),
          onPressed: () => showSupportSheet(context),
          child: const Icon(Icons.headset_mic_rounded, color: Colors.white),
        ),
      ],
    );
  }
}

Future<void> showSupportSheet(BuildContext context) {
  return showModalBottomSheet(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
    builder: (_) => const _SupportSheet(),
  );
}

class _SupportSheet extends StatefulWidget {
  const _SupportSheet();
  @override
  State<_SupportSheet> createState() => _SupportSheetState();
}

class _SupportSheetState extends State<_SupportSheet> {
  String _view = 'menu';
  Map<String, dynamic>? _thread;
  final _draft = TextEditingController();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _subject = TextEditingController();
  String? _error;
  bool _busy = false;
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    final user = context.read<AuthState>().user;
    _name.text = user?.name ?? '';
    _phone.text = user?.phone ?? '';
  }

  @override
  void dispose() {
    _poll?.cancel();
    _draft.dispose();
    _name.dispose();
    _phone.dispose();
    _subject.dispose();
    super.dispose();
  }

  void _watch(String id) {
    _poll?.cancel();
    _poll = Timer.periodic(const Duration(seconds: 4), (_) async {
      try {
        final d = await Api.instance.supportThread(id);
        if (!mounted) return;
        setState(() => _thread = d['thread'] as Map<String, dynamic>?);
      } catch (_) {}
    });
  }

  Future<void> _open(String url) async {
    final uri = Uri.parse(url);
    if (await canLaunchUrl(uri)) await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  Future<void> _sendChat() async {
    final text = _draft.text.trim();
    if (text.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final id = _thread?['_id'] as String?;
      final d = id == null
          ? await Api.instance.startChat(body: text, name: _name.text, phone: _phone.text)
          : await Api.instance.replySupport(id, body: text, name: _name.text);
      _draft.clear();
      final thread = d['thread'] as Map<String, dynamic>;
      setState(() {
        _thread = thread;
        _view = 'chat';
      });
      _watch(thread['_id'] as String);
    } catch (e) {
      setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _raiseTicket() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final d = await Api.instance.createTicket(
        subject: _subject.text.trim(),
        body: _draft.text.trim(),
        name: _name.text,
        phone: _phone.text,
      );
      _draft.clear();
      _subject.clear();
      final thread = d['thread'] as Map<String, dynamic>;
      setState(() {
        _thread = thread;
        _view = 'chat';
      });
      _watch(thread['_id'] as String);
    } catch (e) {
      setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final footer = context.watch<SettingsState>().settings.footer;
    final phones = '${footer['phone'] ?? ''}'.split(RegExp(r'[/|,]')).map((p) => p.trim()).where((p) => p.isNotEmpty).toList();
    final whatsapp = '${footer['whatsapp'] ?? ''}'.trim();
    final user = context.watch<AuthState>().user;
    final height = MediaQuery.of(context).size.height * 0.72;

    Widget row({required IconData icon, required Color color, required String title, required String subtitle, required VoidCallback onTap}) {
      return ListTile(
        onTap: onTap,
        leading: CircleAvatar(backgroundColor: color.withValues(alpha: 0.12), child: Icon(icon, color: color)),
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
        subtitle: Text(subtitle),
        trailing: const Icon(Icons.chevron_right_rounded),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        tileColor: const Color(0xFFF4FBF7),
      );
    }

    return SizedBox(
      height: height,
      child: Padding(
        padding: EdgeInsets.fromLTRB(16, 12, 16, 16 + MediaQuery.of(context).viewInsets.bottom),
        child: Column(
          children: [
            Row(children: [
              const CircleAvatar(backgroundColor: Color(0xFF146C43), child: Icon(Icons.headset_mic_rounded, color: Colors.white)),
              const SizedBox(width: 10),
              const Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Contact Support', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                  Text("Choose how you'd like to reach us", style: TextStyle(color: AppColors.text2, fontSize: 12)),
                ]),
              ),
              IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close_rounded)),
            ]),
            const SizedBox(height: 8),
            if (_view == 'menu')
              Expanded(
                child: ListView(children: [
                  if (whatsapp.isNotEmpty) ...[
                    row(
                      icon: Icons.chat,
                      color: const Color(0xFF25D366),
                      title: 'WhatsApp',
                      subtitle: whatsapp,
                      onTap: () {
                        var digits = whatsapp.replaceAll(RegExp(r'\D'), '');
                        if (digits.startsWith('0')) digits = '233${digits.substring(1)}';
                        _open('https://wa.me/$digits');
                      },
                    ),
                    const SizedBox(height: 8),
                  ],
                  for (final phone in phones) ...[
                    row(
                      icon: Icons.phone,
                      color: AppColors.brand,
                      title: 'Call Us',
                      subtitle: phone,
                      onTap: () => _open('tel:${phone.replaceAll(RegExp(r'[^\d+]'), '')}'),
                    ),
                    const SizedBox(height: 8),
                  ],
                  row(
                    icon: Icons.headset_mic_rounded,
                    color: const Color(0xFF146C43),
                    title: 'Live chat',
                    subtitle: 'Message the EBK team',
                    onTap: () => setState(() => _view = 'chat'),
                  ),
                  const SizedBox(height: 8),
                  row(
                    icon: Icons.confirmation_number_outlined,
                    color: AppColors.warning,
                    title: 'Raise a ticket',
                    subtitle: "We'll SMS you when it moves",
                    onTap: () => setState(() => _view = 'ticket'),
                  ),
                ]),
              ),
            if (_view == 'chat')
              Expanded(
                child: Column(children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton(onPressed: () => setState(() => _view = 'menu'), child: const Text('Back')),
                  ),
                  Expanded(
                    child: ListView(
                      children: [
                        for (final m in ((_thread?['messages'] as List?) ?? []))
                          Align(
                            alignment: m['authorRole'] == 'staff' ? Alignment.centerLeft : Alignment.centerRight,
                            child: Container(
                              margin: const EdgeInsets.only(bottom: 8),
                              padding: const EdgeInsets.all(10),
                              constraints: const BoxConstraints(maxWidth: 280),
                              decoration: BoxDecoration(
                                color: m['authorRole'] == 'staff' ? const Color(0xFFEEF4FF) : const Color(0xFFE7F8EE),
                                borderRadius: BorderRadius.circular(14),
                              ),
                              child: Text('${m['body']}'),
                            ),
                          ),
                      ],
                    ),
                  ),
                  if (_error != null) Text(_error!, style: const TextStyle(color: AppColors.danger, fontSize: 12)),
                  if (user == null)
                    Row(children: [
                      Expanded(child: TextField(controller: _name, decoration: const InputDecoration(hintText: 'Your name'))),
                      const SizedBox(width: 8),
                      Expanded(child: TextField(controller: _phone, decoration: const InputDecoration(hintText: 'Phone'))),
                    ]),
                  Row(children: [
                    Expanded(child: TextField(controller: _draft, decoration: const InputDecoration(hintText: 'Type a message…'))),
                    IconButton(onPressed: _busy ? null : _sendChat, icon: const Icon(Icons.send_rounded, color: Color(0xFF146C43))),
                  ]),
                ]),
              ),
            if (_view == 'ticket')
              Expanded(
                child: ListView(children: [
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton(onPressed: () => setState(() => _view = 'menu'), child: const Text('Back')),
                  ),
                  TextField(controller: _subject, decoration: const InputDecoration(labelText: 'Subject')),
                  if (user == null) ...[
                    const SizedBox(height: 8),
                    TextField(controller: _name, decoration: const InputDecoration(labelText: 'Your name')),
                    const SizedBox(height: 8),
                    TextField(controller: _phone, decoration: const InputDecoration(labelText: 'Phone for SMS updates')),
                  ],
                  const SizedBox(height: 8),
                  TextField(controller: _draft, minLines: 4, maxLines: 6, decoration: const InputDecoration(labelText: 'What happened?')),
                  if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: AppColors.danger))),
                  const SizedBox(height: 12),
                  FilledButton(
                    onPressed: _busy ? null : _raiseTicket,
                    style: FilledButton.styleFrom(backgroundColor: const Color(0xFF146C43)),
                    child: Text(_busy ? 'Sending…' : 'Submit ticket'),
                  ),
                ]),
              ),
          ],
        ),
      ),
    );
  }
}
