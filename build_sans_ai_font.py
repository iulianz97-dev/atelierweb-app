#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generator de fonturi Sans AI (PUA Unicode Scrambled TrueType) pentru Atelierul Web.
Remapează glifele lizibile (ASCII + diacritice românești ăâîșțĂÂÎȘȚ + punctuație)
pe coduri Unicode Private Use Area (U+E100..U+E1FF) amestecate aleator.

- Oamenii văd text 100% normal și clar în browser.
- Scraper-ele AI / boții / copy-paste primesc caractere PUA neinteligibile.
"""

import json
import math
import os
import random
import struct
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
FONTS_OUT_DIR = os.path.join(SCRIPT_DIR, "public", "fonts")
MAP_JS_OUT = os.path.join(SCRIPT_DIR, "public", "sans-ai-map.js")

SOURCE_REGULAR = r"C:\Windows\Fonts\segoeui.ttf"
SOURCE_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"

# Caracterele protejate (ASCII vizibil + diacritice românești + simboluri frecvente)
ASCII_PRINTABLE = [chr(c) for c in range(0x21, 0x7F)]
RO_AND_SYMBOLS = list("ăâîșțĂÂÎȘȚşţŞŢ„”«»–—•€£©®™✓×→←★☆")


def calc_table_checksum(data: bytes) -> int:
    pad = (4 - (len(data) % 4)) % 4
    padded = data + b"\x00" * pad
    total = 0
    for i in range(0, len(padded), 4):
        total = (total + struct.unpack(">I", padded[i:i + 4])[0]) & 0xFFFFFFFF
    return total


def parse_sfnt_tables(font_bytes: bytes):
    sfnt_ver, num_tables = struct.unpack(">IH", font_bytes[:6])
    tables = {}
    for i in range(num_tables):
        off = 12 + i * 16
        tag = font_bytes[off:off + 4].decode("latin1")
        checksum, offset, length = struct.unpack(">III", font_bytes[off + 4:off + 16])
        tables[tag] = font_bytes[offset:offset + length]
    return sfnt_ver, tables


def extract_unicode_to_gid(cmap_bytes: bytes) -> dict:
    _, num_subtables = struct.unpack(">HH", cmap_bytes[:4])
    subtables = []
    for i in range(num_subtables):
        p_id, e_id, off = struct.unpack(">HHI", cmap_bytes[4 + i * 8:12 + i * 8])
        fmt = struct.unpack(">H", cmap_bytes[off:off + 2])[0]
        subtables.append((p_id, e_id, fmt, off))

    # Preferăm Format 12 (Windows/Unicode), apoi Format 4 (Windows Unicode BMP)
    chosen = None
    for pref in [(3, 10, 12), (0, 4, 12), (3, 1, 4), (0, 3, 4)]:
        for st in subtables:
            if st[:3] == pref:
                chosen = st
                break
        if chosen:
            break
    if not chosen:
        raise RuntimeError("Nu s-a găsit o sub-tabelă cmap Unicode compatibilă.")

    _, _, fmt, off = chosen
    mapping = {}

    if fmt == 12:
        n_groups = struct.unpack(">I", cmap_bytes[off + 12:off + 16])[0]
        pos = off + 16
        for _ in range(n_groups):
            start_c, end_c, start_g = struct.unpack(">III", cmap_bytes[pos:pos + 12])
            pos += 12
            if start_c > 0xFFFF:
                continue
            for c in range(start_c, min(end_c, 0xFFFF) + 1):
                mapping[c] = start_g + (c - start_c)
    elif fmt == 4:
        seg_count_x2 = struct.unpack(">H", cmap_bytes[off + 6:off + 8])[0]
        seg_count = seg_count_x2 // 2
        end_codes = struct.unpack(f">{seg_count}H", cmap_bytes[off + 14:off + 14 + seg_count_x2])
        start_off = off + 16 + seg_count_x2
        start_codes = struct.unpack(f">{seg_count}H", cmap_bytes[start_off:start_off + seg_count_x2])
        delta_off = start_off + seg_count_x2
        id_deltas = struct.unpack(f">{seg_count}h", cmap_bytes[delta_off:delta_off + seg_count_x2])
        range_off = delta_off + seg_count_x2
        id_range_offsets = struct.unpack(f">{seg_count}H", cmap_bytes[range_off:range_off + seg_count_x2])

        for i in range(seg_count):
            sc, ec, delta, ro = start_codes[i], end_codes[i], id_deltas[i], id_range_offsets[i]
            if sc == 0xFFFF:
                continue
            for c in range(sc, ec + 1):
                if ro == 0:
                    gid = (c + delta) & 0xFFFF
                else:
                    loc = range_off + i * 2 + ro + (c - sc) * 2
                    gid = struct.unpack(">H", cmap_bytes[loc:loc + 2])[0]
                    if gid != 0:
                        gid = (gid + delta) & 0xFFFF
                if gid != 0:
                    mapping[c] = gid

    return mapping


def build_pua_cmap(space_gid: int, nbsp_gid: int, pua_start: int, ordered_gids: list) -> bytes:
    """Construiește tabela cmap (Format 4, platformele 0/3 și 3/1) 100% validă OTS."""
    n = len(ordered_gids)
    pua_end = pua_start + n - 1

    # 4 segmente: 0x0020, 0x00A0, pua_start..pua_end, 0xFFFF
    start_codes = [0x0020, 0x00A0, pua_start, 0xFFFF]
    end_codes = [0x0020, 0x00A0, pua_end, 0xFFFF]
    id_deltas = [
        (space_gid - 0x0020) & 0xFFFF,
        (nbsp_gid - 0x00A0) & 0xFFFF,
        0,
        1
    ]
    # Segmentul 2 (PUA) folosește glyphIdArray aflat imediat după idRangeOffset[3] => 4 bytes distanță
    id_range_offsets = [0, 0, 4, 0]

    seg_count = 4
    seg_count_x2 = seg_count * 2
    entry_selector = int(math.floor(math.log2(seg_count)))
    search_range = 2 * (2 ** entry_selector)
    range_shift = seg_count_x2 - search_range

    subtable_len = 14 + seg_count_x2 * 4 + 2 + n * 2
    subtable = bytearray()
    subtable += struct.pack(
        ">HHHHHHH",
        4, subtable_len, 0, seg_count_x2, search_range, entry_selector, range_shift
    )
    subtable += struct.pack(f">{seg_count}H", *end_codes)
    subtable += struct.pack(">H", 0)  # reservedPad
    subtable += struct.pack(f">{seg_count}H", *start_codes)
    subtable += struct.pack(f">{seg_count}H", *id_deltas)
    subtable += struct.pack(f">{seg_count}H", *id_range_offsets)
    subtable += struct.pack(f">{n}H", *ordered_gids)

    assert len(subtable) == subtable_len

    # Header cmap: version 0, 2 encoding records (0/3 și 3/1) -> offset 20
    header = struct.pack(">HH", 0, 2)
    header += struct.pack(">HHI", 0, 3, 20)
    header += struct.pack(">HHI", 3, 1, 20)
    return bytes(header + subtable)


def assemble_sfnt(sfnt_ver: int, tables: dict) -> bytes:
    tags = sorted(tables.keys())
    num_tables = len(tags)
    entry_selector = int(math.floor(math.log2(num_tables)))
    search_range = (2 ** entry_selector) * 16
    range_shift = num_tables * 16 - search_range

    # Zero-out head.checkSumAdjustment înainte de checksum
    if "head" in tables:
        head_mut = bytearray(tables["head"])
        head_mut[8:12] = b"\x00\x00\x00\x00"
        tables["head"] = bytes(head_mut)

    offset = 12 + num_tables * 16
    directory = bytearray()
    body = bytearray()
    head_offset = None

    for tag in tags:
        data = tables[tag]
        length = len(data)
        csum = calc_table_checksum(data)
        if tag == "head":
            head_offset = offset
        directory += struct.pack(">4sIII", tag.encode("latin1"), csum, offset, length)
        body += data
        pad = (4 - (length % 4)) % 4
        if pad:
            body += b"\x00" * pad
        offset += length + pad

    sfnt_header = struct.pack(">IHHHH", sfnt_ver, num_tables, search_range, entry_selector, range_shift)
    full = bytearray(sfnt_header + directory + body)

    if head_offset is not None:
        whole_sum = calc_table_checksum(bytes(full))
        adj = (0xB1B0AFBA - whole_sum) & 0xFFFFFFFF
        full[head_offset + 8:head_offset + 12] = struct.pack(">I", adj)

    return bytes(full)


def build_scrambled_font(src_path: str, dst_path: str, char_to_pua: dict, pua_start: int):
    with open(src_path, "rb") as f:
        raw = f.read()

    sfnt_ver, tables = parse_sfnt_tables(raw)
    orig_map = extract_unicode_to_gid(tables["cmap"])

    space_gid = orig_map.get(0x0020, 3)
    nbsp_gid = orig_map.get(0x00A0, space_gid)

    # Construim vectorul ordonat de glyphId pentru fiecare cod PUA
    pua_to_char = {pua: ch for ch, pua in char_to_pua.items()}
    ordered_gids = []
    for code in range(pua_start, pua_start + len(char_to_pua)):
        ch = pua_to_char[code]
        gid = orig_map.get(ord(ch), 0)
        ordered_gids.append(gid)

    tables["cmap"] = build_pua_cmap(space_gid, nbsp_gid, pua_start, ordered_gids)

    # Eliminăm DSIG (semnătura veche nu mai e validă) și GSUB (evităm ligaturi nedorite)
    tables.pop("DSIG", None)
    tables.pop("GSUB", None)

    # Actualizăm OS/2 usFirstCharIndex & usLastCharIndex
    if "OS/2" in tables and len(tables["OS/2"]) >= 68:
        os2 = bytearray(tables["OS/2"])
        os2[64:68] = struct.pack(">HH", 0x0020, pua_start + len(char_to_pua) - 1)
        tables["OS/2"] = bytes(os2)

    out_bytes = assemble_sfnt(sfnt_ver, tables)
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    with open(dst_path, "wb") as f:
        f.write(out_bytes)
    return len(out_bytes)


def main():
    # Selectăm doar caracterele prezente în ambele fonturi (Regular & Bold)
    with open(SOURCE_REGULAR, "rb") as f:
        reg_map = extract_unicode_to_gid(parse_sfnt_tables(f.read())[1]["cmap"])
    with open(SOURCE_BOLD, "rb") as f:
        bold_map = extract_unicode_to_gid(parse_sfnt_tables(f.read())[1]["cmap"])

    candidates = []
    seen = set()
    for ch in ASCII_PRINTABLE + RO_AND_SYMBOLS:
        if ch not in seen and ord(ch) in reg_map and ord(ch) in bold_map:
            seen.add(ch)
            candidates.append(ch)

    pua_start = 0xE100
    pua_codes = list(range(pua_start, pua_start + len(candidates)))
    rng = random.SystemRandom()
    rng.shuffle(pua_codes)

    char_to_pua = {ch: code for ch, code in zip(candidates, pua_codes)}

    reg_out = os.path.join(FONTS_OUT_DIR, "sans-ai-regular.ttf")
    bold_out = os.path.join(FONTS_OUT_DIR, "sans-ai-bold.ttf")

    reg_size = build_scrambled_font(SOURCE_REGULAR, reg_out, char_to_pua, pua_start)
    bold_size = build_scrambled_font(SOURCE_BOLD, bold_out, char_to_pua, pua_start)

    # Scriem tabelul de codare JS pentru browser & generatorul de site-uri
    js_map = {ch: chr(code) for ch, code in char_to_pua.items()}
    js_content = f"""// Motor Sans AI — Codare PUA Unicode anti-AI scraper (generat local)
// Total caractere protejate: {len(js_map)} (ASCII + diacritice românești ăâîșțĂÂÎȘȚ)
(function () {{
  const MAP = {json.dumps(js_map, ensure_ascii=True)};
  const REVERSE_MAP = {{}};
  for (const [k, v] of Object.entries(MAP)) REVERSE_MAP[v] = k;

  function encodeSansAI(str) {{
    if (str == null) return '';
    let out = '';
    const s = String(str);
    for (let i = 0; i < s.length; i++) {{
      const ch = s[i];
      out += MAP[ch] || ch;
    }}
    return out;
  }}

  function decodeSansAI(str) {{
    if (str == null) return '';
    let out = '';
    const s = String(str);
    for (let i = 0; i < s.length; i++) {{
      const ch = s[i];
      out += REVERSE_MAP[ch] || ch;
    }}
    return out;
  }}

  // Codifică toate nodurile text vizibile din DOM (păstrând intacte input-urile, scripturile, stilurile)
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'PRE', 'IFRAME']);

  function protectDomTree(root) {{
    if (!root || typeof document === 'undefined') return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {{
      acceptNode(node) {{
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.closest('[data-sansai-skip="1"]')) return NodeFilter.FILTER_REJECT;
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }}
    }});
    const nodes = [];
    let cur;
    while ((cur = walker.nextNode())) nodes.push(cur);
    for (const n of nodes) {{
      if (n.__sansAiEncoded === n.nodeValue) continue;
      const enc = encodeSansAI(n.nodeValue);
      n.nodeValue = enc;
      n.__sansAiEncoded = enc;
    }}
  }}

  window.SANS_AI_MAP = MAP;
  window.SANS_AI_ENCODE = encodeSansAI;
  window.SANS_AI_DECODE = decodeSansAI;
  window.SANS_AI_PROTECT_DOM = protectDomTree;
}})();
"""
    with open(MAP_JS_OUT, "w", encoding="utf-8") as f:
        f.write(js_content)

    # Test vizual cu Pillow
    from PIL import Image, ImageDraw, ImageFont
    sample_ro = "Atelierul Web — Protecție Sans AI (ăâîșțĂÂÎȘȚ 12345)"
    encoded_ro = "".join(chr(char_to_pua.get(c, ord(c))) for c in sample_ro)
    img = Image.new("RGB", (980, 180), (11, 17, 32))
    draw = ImageDraw.Draw(img)
    font_reg = ImageFont.truetype(reg_out, 28)
    font_bold = ImageFont.truetype(bold_out, 30)
    draw.text((24, 28), encoded_ro, fill=(241, 245, 249), font=font_bold)
    draw.text((24, 88), encoded_ro, fill=(56, 189, 248), font=font_reg)

    preview_path = os.path.join(SCRIPT_DIR, "data", "sans_ai_verify.png")
    os.makedirs(os.path.dirname(preview_path), exist_ok=True)
    img.save(preview_path)

    print(f"OK! Caractere mapate PUA: {len(char_to_pua)}")
    print(f"Regular TTF: {reg_out} ({reg_size // 1024} KB)")
    print(f"Bold TTF:    {bold_out} ({bold_size // 1024} KB)")
    print(f"Text original: {sample_ro}")
    print(f"Ce vede AI-ul: {repr(encoded_ro[:36])}...")
    print(f"Imagine verificare: {preview_path}")


if __name__ == "__main__":
    main()
