import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mtek_inventory/core/theme.dart';

void main() {
  test('legacy and Material dropdowns use readable light and dark colors', () {
    final light = MtekTheme.light();
    final dark = MtekTheme.dark();

    // DropdownButton/FormField popups use canvasColor, while DropdownMenu
    // uses dropdownMenuTheme. Keep both implementations in sync by theme.
    expect(light.canvasColor, Colors.white);
    expect(light.dropdownMenuTheme.menuStyle?.backgroundColor?.resolve(const <WidgetState>{}), Colors.white);
    expect(light.dropdownMenuTheme.textStyle?.color, Mtek.gray900);

    expect(dark.canvasColor, Mtek.navy800);
    expect(dark.dropdownMenuTheme.menuStyle?.backgroundColor?.resolve(const <WidgetState>{}), Mtek.navy800);
    expect(dark.dropdownMenuTheme.textStyle?.color, Colors.white);
    expect(dark.focusColor, Mtek.navy600);
    expect(dark.hoverColor, Mtek.navy700);
  });
}
