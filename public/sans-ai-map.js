// Motor Sans AI — Codare PUA Unicode anti-AI scraper (generat local)
// Total caractere protejate: 123 (ASCII + diacritice românești ăâîșțĂÂÎȘȚ)
(function () {
  const MAP = {"!": "\ue106", "\"": "\ue149", "#": "\ue155", "$": "\ue146", "%": "\ue11b", "&": "\ue11f", "'": "\ue13c", "(": "\ue16e", ")": "\ue113", "*": "\ue15b", "+": "\ue13b", ",": "\ue126", "-": "\ue150", ".": "\ue166", "/": "\ue158", "0": "\ue12c", "1": "\ue156", "2": "\ue132", "3": "\ue108", "4": "\ue118", "5": "\ue15a", "6": "\ue16a", "7": "\ue125", "8": "\ue129", "9": "\ue142", ":": "\ue116", ";": "\ue157", "<": "\ue144", "=": "\ue148", ">": "\ue10b", "?": "\ue154", "@": "\ue134", "A": "\ue165", "B": "\ue11c", "C": "\ue10e", "D": "\ue11a", "E": "\ue176", "F": "\ue151", "G": "\ue178", "H": "\ue112", "I": "\ue160", "J": "\ue124", "K": "\ue133", "L": "\ue14b", "M": "\ue111", "N": "\ue16d", "O": "\ue13a", "P": "\ue10f", "Q": "\ue15e", "R": "\ue11d", "S": "\ue12e", "T": "\ue174", "U": "\ue141", "V": "\ue16b", "W": "\ue107", "X": "\ue127", "Y": "\ue163", "Z": "\ue145", "[": "\ue10a", "\\": "\ue10c", "]": "\ue159", "^": "\ue128", "_": "\ue14f", "`": "\ue13d", "a": "\ue16c", "b": "\ue15d", "c": "\ue147", "d": "\ue138", "e": "\ue175", "f": "\ue110", "g": "\ue172", "h": "\ue104", "i": "\ue14a", "j": "\ue11e", "k": "\ue131", "l": "\ue14d", "m": "\ue169", "n": "\ue120", "o": "\ue123", "p": "\ue173", "q": "\ue171", "r": "\ue103", "s": "\ue15f", "t": "\ue100", "u": "\ue179", "v": "\ue14c", "w": "\ue109", "x": "\ue117", "y": "\ue14e", "z": "\ue114", "{": "\ue139", "|": "\ue170", "}": "\ue12d", "~": "\ue130", "\u0103": "\ue16f", "\u00e2": "\ue136", "\u00ee": "\ue152", "\u0219": "\ue135", "\u021b": "\ue17a", "\u0102": "\ue177", "\u00c2": "\ue12a", "\u00ce": "\ue140", "\u0218": "\ue10d", "\u021a": "\ue12f", "\u015f": "\ue143", "\u0163": "\ue164", "\u015e": "\ue15c", "\u0162": "\ue12b", "\u201e": "\ue119", "\u201d": "\ue101", "\u00ab": "\ue121", "\u00bb": "\ue13f", "\u2013": "\ue13e", "\u2014": "\ue137", "\u2022": "\ue153", "\u20ac": "\ue122", "\u00a3": "\ue162", "\u00a9": "\ue102", "\u00ae": "\ue168", "\u2122": "\ue161", "\u00d7": "\ue105", "\u2192": "\ue115", "\u2190": "\ue167"};
  const REVERSE_MAP = {};
  for (const [k, v] of Object.entries(MAP)) REVERSE_MAP[v] = k;

  function encodeSansAI(str) {
    if (str == null) return '';
    let out = '';
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      out += MAP[ch] || ch;
    }
    return out;
  }

  function decodeSansAI(str) {
    if (str == null) return '';
    let out = '';
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      out += REVERSE_MAP[ch] || ch;
    }
    return out;
  }

  // Codifică toate nodurile text vizibile din DOM (păstrând intacte input-urile, scripturile, stilurile)
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'PRE', 'IFRAME']);

  function protectDomTree(root) {
    if (!root || typeof document === 'undefined') return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.closest('[data-sansai-skip="1"]')) return NodeFilter.FILTER_REJECT;
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    let cur;
    while ((cur = walker.nextNode())) nodes.push(cur);
    for (const n of nodes) {
      if (n.__sansAiEncoded === n.nodeValue) continue;
      const enc = encodeSansAI(n.nodeValue);
      n.nodeValue = enc;
      n.__sansAiEncoded = enc;
    }
  }

  window.SANS_AI_MAP = MAP;
  window.SANS_AI_ENCODE = encodeSansAI;
  window.SANS_AI_DECODE = decodeSansAI;
  window.SANS_AI_PROTECT_DOM = protectDomTree;
})();
