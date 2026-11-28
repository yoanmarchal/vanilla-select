# Screen reader testing

Automated tests (axe, keyboard, focus) cannot tell what a screen reader actually announces.
Run this checklist on the demo (`pnpm dev`, then open `index.html`) before each release, and
record the results in the table at the end.

## Matrix

| Screen reader | Browser | Platform |
| ------------- | ------- | -------- |
| NVDA          | Firefox | Windows  |
| NVDA          | Chrome  | Windows  |
| JAWS          | Chrome  | Windows  |
| Narrator      | Edge    | Windows  |
| VoiceOver     | Safari  | macOS    |
| VoiceOver     | Safari  | iOS      |
| TalkBack      | Chrome  | Android  |

## Checks

For the **Month** (search), **Season** (groups, clearable) and **Disabled** fields:

1. **Name, role, value**: tabbing to the control announces its label, "combo box" (or the
   platform equivalent), the current value or the placeholder, and "collapsed".
2. **Help text**: Month also reads "Type to filter. August is closed this year."
   (`aria-describedby` forwarding).
3. **Required**: Month is announced as required.
4. **Open**: Alt+Down / Down (desktop) or double tap (mobile) announces "expanded".
5. **Navigation**: arrows announce each option, its position ("3 of 12") and its selected
   state; the disabled option "August (closed)" is announced as unavailable/dimmed.
6. **Groups**: in Season, moving into "Cold" announces the group name.
7. **Selection**: Enter announces the new value and "collapsed"; focus stays on the control.
8. **Search**: typing "ma" in Month announces the result count once you pause (not on every
   keystroke); "zz" announces "No results".
9. **Clear**: in Season, Tab reaches "Clear selection, button"; activating it announces the
   placeholder value.
10. **Disabled**: the Disabled field is announced as unavailable and is skipped by Tab.
11. **Validation**: submitting with an empty Month moves focus to it and announces it invalid.
12. **Mobile**: swiping reaches every option; double tap selects. Compare with
    `nativeOnTouch: true`, which should open the OS picker.

## Known platform differences

- iOS VoiceOver has historically limited support for `aria-activedescendant` in select-only
  comboboxes: if options are not announced while navigating, consider `nativeOnTouch: true`.
- In `native: 'auto'` mode (customizable `<select>`), announcements come from the browser's
  own `<select>` implementation and are expected to match a regular select.

## Results

| Date | Tester | SR + browser | Version | Result | Notes |
| ---- | ------ | ------------ | ------- | ------ | ----- |
|      |        |              |         |        |       |
