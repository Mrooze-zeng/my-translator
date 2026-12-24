const MAC_USER_AGENT = /Macintosh|Mac OS X/;

export function isMacOS(): boolean {
  return typeof navigator !== "undefined" && MAC_USER_AGENT.test(navigator.userAgent);
}

const MAC_MODIFIER_SYMBOLS: Record<string, string> = {
  ctrl: "⌃",
  control: "⌃",
  alt: "⌥",
  option: "⌥",
  shift: "⇧",
  super: "⌘",
  meta: "⌘",
  cmd: "⌘",
  command: "⌘",
};

const MAC_MODIFIER_ORDER = ["⌃", "⌥", "⇧", "⌘"];

export function formatShortcut(shortcut: string, mac = isMacOS()): string {
  if (!mac) return shortcut;
  const parts = shortcut.split("+").map((part) => part.trim()).filter(Boolean);
  const modifiers: string[] = [];
  let key = "";

  for (const part of parts) {
    const symbol = MAC_MODIFIER_SYMBOLS[part.toLowerCase()];
    if (symbol) modifiers.push(symbol);
    else key = part.length === 1 ? part.toUpperCase() : part;
  }

  const orderedModifiers = [...new Set(modifiers)].sort(
    (a, b) => MAC_MODIFIER_ORDER.indexOf(a) - MAC_MODIFIER_ORDER.indexOf(b),
  );
  return [...orderedModifiers, key].filter(Boolean).join(" + ");
}

export function normalizeShortcutInput(value: string, mac = isMacOS()): string {
  if (!mac) return value;
  const aliases: Record<string, string> = {
    "⌃": "Ctrl",
    "⌥": "Alt",
    "⇧": "Shift",
    "⌘": "Super",
  };
  const withNamedModifiers = value.replace(/[⌃⌥⇧⌘]/g, (symbol) => `${aliases[symbol]}+`);
  const modifierAliases: Record<string, string> = {
    control: "Ctrl",
    option: "Alt",
    cmd: "Super",
    command: "Super",
    meta: "Super",
  };
  return withNamedModifiers
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => modifierAliases[part.toLowerCase()] ?? part)
    .join("+");
}
