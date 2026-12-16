// 5x7 letters, one 5-bit row per hex pair. Used for the title that breaks apart.
const GLYPHS: Record<string, string> = {
  A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1E11111111111E', E: '1F10101E10101F', F: '1F10101E101010',
  G: '0E11101711110F', H: '1111111F111111', I: '0E04040404040E', J: '0702020202120C', K: '11121418141211', L: '1010101010101F',
  M: '111B1515111111', N: '11191513111111', O: '0E11111111110E', P: '1E11111E101010', Q: '0E11111115120D', R: '1E11111E141211',
  S: '0F10100E01011E', T: '1F040404040404', U: '1111111111110E', V: '11111111110A04', W: '11111115151B11', X: '11110A040A1111',
  Y: '11110A04040404', Z: '1F01020408101F', 0: '0E11131519110E', 1: '040C040404040E', 2: '0E11010204081F', 3: '1F02040201110E',
  4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E', 9: '0E11110F01020C', '!': '04040404040004',
};

/** Filled cells of a line of text, in letter-grid units. Width is 6 per letter. */
export function cells(text: string): { x: number; y: number }[] {
  return [...text.toUpperCase()].flatMap((ch, i) => {
    const g = GLYPHS[ch];
    if (!g) return [];
    const out: { x: number; y: number }[] = [];
    for (let y = 0; y < 7; y++) {
      const bits = parseInt(g.slice(y * 2, y * 2 + 2), 16);
      for (let x = 0; x < 5; x++) if (bits & (16 >> x)) out.push({ x: i * 6 + x, y });
    }
    return out;
  });
}
