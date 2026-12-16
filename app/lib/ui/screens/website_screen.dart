import 'dart:convert';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';

import '../../core/theme.dart';
import '../../data/auth_store.dart';
import '../../data/store.dart';
import '../widgets.dart';

/// CEO/Admin publishing console for public-facing site content. Operational
/// stock remains managed by the normal Stock workflows and is never published
/// as a public count or availability indicator.
class WebsiteScreen extends StatefulWidget {
  const WebsiteScreen({super.key});
  @override
  State<WebsiteScreen> createState() => _WebsiteScreenState();
}

class _WebsiteScreenState extends State<WebsiteScreen> {
  Map<String, dynamic> _content = {};
  final Map<String, TextEditingController> _controllers = {};
  bool _loading = true;
  bool _loadFailed = false;
  bool _publishing = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final controller in _controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _reloadLatest() async {
    if (!mounted) return;
    for (final controller in _controllers.values) {
      controller.dispose();
    }
    _controllers.clear();
    setState(() { _loading = true; _loadFailed = false; });
    await _load();
  }

  Future<void> _load() async {
    try {
      final content = await AppStore.instance.loadWebsiteContent();
      if (!mounted) return;
      final draft = _copyMap(content);
      final gallery = _items(draft, 'gallery');
      for (final item in gallery) {
        for (final key in ['title', 'description', 'category', 'imageAlt']) {
          if (item[key] is String) item[key] = _fullCompanyName(item[key] as String);
        }
      }
      draft['gallery'] = gallery;
      setState(() {
        _content = draft;
        _loading = false;
        _loadFailed = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() { _loading = false; _loadFailed = true; });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        backgroundColor: Mtek.danger,
        content: Text('Could not load website content: ${_message(error)}'),
        action: SnackBarAction(label: 'Retry', onPressed: _load),
      ));
    }
  }

  static Map<String, dynamic> _copyMap(Map<String, dynamic> input) =>
      (jsonDecode(jsonEncode(input)) as Map).cast<String, dynamic>();

  static String _fullCompanyName(String value) => value
      .replaceAll(RegExp(r'M-Tek Fire & Safety(?! Ltd)'), 'M-Tek Fire & Safety Ltd')
      .replaceAll(RegExp(r'M-Tek(?! Fire & Safety Ltd)'), 'M-Tek Fire & Safety Ltd');

  static List<Map<String, dynamic>> _items(Map<String, dynamic> content, String key) =>
      ((content[key] as List?) ?? const []).whereType<Map>()
          .map((item) => item.cast<String, dynamic>()).toList();

  Map<String, dynamic> _section(String key) =>
      ((_content[key] as Map?) ?? const {}).cast<String, dynamic>();

  TextEditingController _controller(String section, String key) {
    final id = '$section.$key';
    return _controllers.putIfAbsent(id, () => TextEditingController(
      text: '${_section(section)[key] ?? ''}',
    ));
  }

  void _setField(String section, String key, String value) {
    final current = Map<String, dynamic>.from(_section(section));
    current[key] = value;
    _content[section] = current;
  }

  Future<void> _publish() async {
    if (!AuthStore.instance.isManagement || _publishing) return;
    setState(() => _publishing = true);
    try {
      await AppStore.instance.publishWebsiteContent(_content);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('Website changes published. The public site will refresh its content automatically.'),
      ));
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        backgroundColor: Mtek.danger,
        content: Text('Website changes were not published: ${_message(error)}'),
        action: SnackBarAction(label: 'Reload latest', onPressed: () { _reloadLatest(); }),
      ));
    } finally {
      if (mounted) setState(() => _publishing = false);
    }
  }

  String _label(String value) {
    final spaced = value.replaceAllMapped(RegExp(r'([a-z])([A-Z])'), (m) => '${m[1]} ${m[2]}');
    return spaced.replaceAll('_', ' ').split(' ').map((part) =>
      part.isEmpty ? part : '${part[0].toUpperCase()}${part.substring(1)}').join(' ');
  }

  bool _multiline(String key) => RegExp(r'description|address|tagline|hours|title|body|intro|alt', caseSensitive: false).hasMatch(key);

  Widget _field(String section, String key) {
    final multiline = _multiline(key);
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextField(
        controller: _controller(section, key),
        minLines: multiline ? 2 : 1,
        maxLines: multiline ? 5 : 1,
        maxLength: multiline ? 1200 : 500,
        decoration: InputDecoration(labelText: _label(key), alignLabelWithHint: multiline),
        onChanged: (value) => _setField(section, key, value),
      ),
    );
  }

  Widget _fields(String section, {String? title, String? help}) {
    final values = _section(section);
    final keys = values.keys.toList()..sort();
    return ListView(padding: const EdgeInsets.all(16), children: [
      if (title != null) Text(title, style: Theme.of(context).textTheme.titleLarge),
      if (help != null) Padding(
        padding: const EdgeInsets.only(top: 6, bottom: 12),
        child: Text(help, style: Theme.of(context).textTheme.bodySmall),
      ),
      if (keys.isEmpty) const EmptyHint('No editable fields are configured yet.'),
      for (final key in keys) _field(section, key),
    ]);
  }

  Future<Map<String, dynamic>?> _editItem({
    required Map<String, dynamic>? original,
    required String itemType,
  }) async {
    final gallery = itemType == 'gallery item';
    final faq = itemType == 'FAQ';
    final item = <String, dynamic>{
      'id': original?['id'] ?? '${gallery ? 'gallery' : 'service'}-${DateTime.now().microsecondsSinceEpoch}',
      'title': original?['title'] ?? '',
      'description': original?['description'] ?? '',
      'category': original?['category'] ?? '',
      'image': original?['image'] ?? '',
      'imageAlt': original?['imageAlt'] ?? '',
      'tags': original?['tags'] ?? '',
      'active': original?['active'] != false,
      'sort': original?['sort'] ?? 0,
    };
    final controllers = <String, TextEditingController>{
      for (final key in ['title', 'description', 'category', 'image', 'imageAlt', 'tags'])
        key: TextEditingController(text: '${item[key] ?? ''}'),
    };
    var active = item['active'] == true;
    try {
      return await showDialog<Map<String, dynamic>>(
        context: context,
        builder: (dialogContext) => StatefulBuilder(builder: (context, setDialogState) => AlertDialog(
          title: Text(original == null ? 'Add $itemType' : 'Edit $itemType'),
          content: SizedBox(width: 520, child: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
            for (final key in ['title', if (!faq) 'category', 'description', if (gallery) 'tags', if (!faq) 'imageAlt', if (!faq) 'image'])
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: TextField(
                  controller: controllers[key],
                  minLines: key == 'description' ? 2 : 1,
                  maxLines: key == 'description' ? 4 : 1,
                  decoration: InputDecoration(
                    labelText: _label(key),
                    suffixIcon: key == 'image' ? IconButton(
                      tooltip: 'Upload image', icon: const Icon(Icons.upload_file),
                      onPressed: () async {
                        try {
                          final result = await FilePicker.platform.pickFiles(
                            type: FileType.image, allowMultiple: false, withData: true,
                          );
                          if (result == null || result.files.isEmpty) return;
                          final file = result.files.first;
                          final bytes = file.bytes;
                          if (bytes == null || bytes.isEmpty) throw Exception('Could not read the selected image');
                          if (bytes.length > 3 * 1024 * 1024) throw Exception('Image must be smaller than 3 MB');
                          final ext = (file.extension ?? '').toLowerCase();
                          final mime = switch (ext) {
                            'png' => 'image/png',
                            'webp' => 'image/webp',
                            'jpg' || 'jpeg' => 'image/jpeg',
                            _ => throw Exception('Choose a JPEG, PNG, or WebP image'),
                          };
                          final url = await AppStore.instance.uploadWebsiteImage('data:$mime;base64,${base64Encode(bytes)}');
                          controllers['image']!.text = url;
                          if (context.mounted) setDialogState(() {});
                        } catch (error) {
                          if (!context.mounted) return;
                          ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                            backgroundColor: Mtek.danger, content: Text(_message(error)),
                          ));
                        }
                      },
                    ) : null,
                  ),
                ),
              ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Visible on the public website'),
              value: active,
              onChanged: (value) => setDialogState(() => active = value),
            ),
          ]))),
          actions: [
            TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Cancel')),
            FilledButton(onPressed: () {
              for (final entry in controllers.entries) {
                item[entry.key] = entry.value.text.trim();
              }
              if ('${item['title']}'.isEmpty) return;
              item['active'] = active;
              Navigator.pop(dialogContext, item);
            }, child: const Text('Done')),
          ],
        )),
      );
    } finally {
      for (final controller in controllers.values) {
        controller.dispose();
      }
    }
  }

  Future<void> _editListItem(String section, {Map<String, dynamic>? item}) async {
    final itemType = switch (section) {
      'gallery' => 'gallery item',
      'faqs' => 'FAQ',
      _ => 'service',
    };
    final updated = await _editItem(original: item, itemType: itemType);
    if (updated == null || !mounted) return;
    final values = _items(_content, section);
    final index = values.indexWhere((entry) => entry['id'] == updated['id']);
    if (index == -1) {
      updated['sort'] = values.length;
      values.add(updated);
    } else {
      values[index] = updated;
    }
    setState(() => _content[section] = values);
  }

  void _removeListItem(String section, Map<String, dynamic> item) {
    final values = _items(_content, section)..removeWhere((entry) => entry['id'] == item['id']);
    setState(() => _content[section] = values);
  }

  Widget _listModule(String section, {required String title, required String addLabel, required String help}) {
    final gallery = section == 'gallery';
    final values = _items(_content, section)..sort((a, b) =>
      (a['sort'] as num? ?? 0).compareTo(b['sort'] as num? ?? 0));
    return Column(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
        child: Row(children: [
          Expanded(child: Text(title, style: Theme.of(context).textTheme.titleLarge)),
          FilledButton.icon(
            onPressed: () => _editListItem(section),
            icon: Icon(gallery ? Icons.add_photo_alternate_outlined : Icons.add),
            label: Text(addLabel),
          ),
        ]),
      ),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Align(alignment: Alignment.centerLeft, child: Text(
          help,
          style: Theme.of(context).textTheme.bodySmall,
        )),
      ),
      const SizedBox(height: 8),
      Expanded(child: values.isEmpty
        ? EmptyHint(gallery ? 'No website gallery items' : section == 'faqs' ? 'No website FAQs' : 'No website services')
        : ReorderableListView.builder(
            padding: const EdgeInsets.all(12),
            itemCount: values.length,
            onReorder: (oldIndex, newIndex) {
              setState(() {
                if (newIndex > oldIndex) newIndex--;
                final moved = values.removeAt(oldIndex);
                values.insert(newIndex, moved);
                for (var i = 0; i < values.length; i++) {
                  values[i]['sort'] = i;
                }
                _content[section] = values;
              });
            },
            itemBuilder: (context, index) {
              final item = values[index];
              return Card(key: ValueKey(item['id']), child: ListTile(
                leading: item['image'] is String && '${item['image']}'.isNotEmpty
                  ? ClipRRect(borderRadius: BorderRadius.circular(6), child: Image.network(
                      '${item['image']}', width: 54, height: 54, fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => const Icon(Icons.image_not_supported_outlined),
                    ))
                  : const CircleAvatar(child: Icon(Icons.image_outlined)),
                title: Text('${item['title'] ?? ''}', maxLines: 1, overflow: TextOverflow.ellipsis),
                subtitle: Text('${item['category'] ?? ''} · ${item['active'] == false ? 'Hidden' : 'Published'}', maxLines: 1),
                trailing: Wrap(children: [
                  IconButton(tooltip: 'Edit', onPressed: () => _editListItem(section, item: item), icon: const Icon(Icons.edit_outlined)),
                  IconButton(tooltip: 'Remove', onPressed: () => _removeListItem(section, item), icon: const Icon(Icons.delete_outline)),
                ]),
              ));
            },
          )),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_loadFailed) return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
      const EmptyHint('Website content could not be loaded. Publishing is disabled to protect the live site.'),
      const SizedBox(height: 12),
      FilledButton.icon(onPressed: _load, icon: const Icon(Icons.refresh), label: const Text('Try again')),
    ]));
    if (!AuthStore.instance.isManagement) return const EmptyHint('Website publishing is limited to CEO/Admin accounts.');
    return DefaultTabController(length: 5, child: Column(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 8),
        child: Row(children: [
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('M-Tek Fire & Safety Ltd website manager', style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 3),
            Text('Edit public site content from the app. Stock counts and staff records stay private.',
              style: Theme.of(context).textTheme.bodySmall),
          ])),
          FilledButton.icon(
            onPressed: _publishing ? null : _publish,
            icon: _publishing ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.publish),
            label: Text(_publishing ? 'Publishing…' : 'Publish changes'),
          ),
        ]),
      ),
      const TabBar(isScrollable: true, tabs: [
        Tab(icon: Icon(Icons.business_outlined), text: 'Site details'),
        Tab(icon: Icon(Icons.web_outlined), text: 'Page copy'),
        Tab(icon: Icon(Icons.home_repair_service_outlined), text: 'Services'),
        Tab(icon: Icon(Icons.photo_library_outlined), text: 'Gallery'),
        Tab(icon: Icon(Icons.question_answer_outlined), text: 'FAQs'),
      ]),
      Expanded(child: TabBarView(children: [
        _fields('settings', title: 'Company and contact details', help: 'These details are reused for phone, WhatsApp, email, address and social links across the public website.'),
        _fields('pages', title: 'Page copy', help: 'Edit the public page headings, descriptions and calls to action without editing website source files.'),
        _listModule('services', title: 'Website services', addLabel: 'Add service', help: 'Manage the services shown on the public Services page.'),
        _listModule(
          'gallery',
          title: 'M-Tek Fire & Safety Ltd public Gallery',
          addLabel: 'Add image',
          help: 'Changes stay in this draft until you publish. Published product photos also sync automatically from the public catalogue. Staff records, stock counts, and customer-site photos are never copied from the app Gallery.',
        ),
        _listModule('faqs', title: 'Website FAQs', addLabel: 'Add FAQ', help: 'Edit the questions and answers shown on the public Contact page.'),
      ])),
    ]));
  }
}

String _message(Object error) => error.toString().replaceFirst('Exception: ', '');
