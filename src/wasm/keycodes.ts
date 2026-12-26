// Exact KeyboardEvent.code -> zrowui_abi.KeyCode wire u16 map.
// Generated directly from zrowui-blood/pkg/abi/key_codes.blood (KEY_CODE_COUNT = 165).

const KEY_CODE_NAMES: readonly string[] = [
  'Unidentified', 'Backquote', 'Backslash', 'BracketLeft', 'BracketRight', 'Comma',
  'Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5',
  'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Equal', 'IntlBackslash',
  'IntlRo', 'IntlYen', 'KeyA', 'KeyB', 'KeyC', 'KeyD',
  'KeyE', 'KeyF', 'KeyG', 'KeyH', 'KeyI', 'KeyJ',
  'KeyK', 'KeyL', 'KeyM', 'KeyN', 'KeyO', 'KeyP',
  'KeyQ', 'KeyR', 'KeyS', 'KeyT', 'KeyU', 'KeyV',
  'KeyW', 'KeyX', 'KeyY', 'KeyZ', 'Minus', 'Period',
  'Quote', 'Semicolon', 'Slash', 'AltLeft', 'AltRight', 'Backspace',
  'CapsLock', 'ContextMenu', 'ControlLeft', 'ControlRight', 'Enter', 'MetaLeft',
  'MetaRight', 'ShiftLeft', 'ShiftRight', 'Space', 'Tab', 'Convert',
  'KanaMode', 'Lang1', 'Lang2', 'Lang3', 'Lang4', 'Lang5',
  'NonConvert', 'Delete', 'End', 'Help', 'Home', 'Insert',
  'PageDown', 'PageUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp',
  'NumLock', 'Numpad0', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4',
  'Numpad5', 'Numpad6', 'Numpad7', 'Numpad8', 'Numpad9', 'NumpadAdd',
  'NumpadComma', 'NumpadDecimal', 'NumpadDivide', 'NumpadEnter', 'NumpadEqual', 'NumpadMultiply',
  'NumpadParenLeft', 'NumpadParenRight', 'NumpadSubtract', 'Escape', 'F1', 'F2',
  'F3', 'F4', 'F5', 'F6', 'F7', 'F8',
  'F9', 'F10', 'F11', 'F12', 'F13', 'F14',
  'F15', 'F16', 'F17', 'F18', 'F19', 'F20',
  'F21', 'F22', 'F23', 'F24', 'Fn', 'PrintScreen',
  'ScrollLock', 'Pause', 'BrowserBack', 'BrowserFavorites', 'BrowserForward', 'BrowserHome',
  'BrowserRefresh', 'BrowserSearch', 'BrowserStop', 'Eject', 'LaunchApp1', 'LaunchApp2',
  'LaunchMail', 'MediaPlayPause', 'MediaSelect', 'MediaStop', 'MediaTrackNext', 'MediaTrackPrevious',
  'Power', 'Sleep', 'AudioVolumeDown', 'AudioVolumeMute', 'AudioVolumeUp', 'WakeUp',
  'Again', 'Copy', 'Cut', 'Find', 'Open', 'Paste',
  'Props', 'Select', 'Undo',
];

const CODE_TO_ID = new Map<string, number>();
for (let i = 0; i < KEY_CODE_NAMES.length; i++) {
  CODE_TO_ID.set(KEY_CODE_NAMES[i], i);
}

export function keyCodeFromEvent(code: string): number {
  return CODE_TO_ID.get(code) ?? 0;
}

export function modifierBits(e: {
  shiftKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
}): number {
  let m = 0;
  if (e.shiftKey) m |= 1;
  if (e.ctrlKey) m |= 2;
  if (e.altKey) m |= 4;
  if (e.metaKey) m |= 8;
  return m;
}
