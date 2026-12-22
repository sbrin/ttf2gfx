import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {BdfFormatError, readBdf} from '../index';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixture = readFileSync(join(__dirname, '../fixtures/u8g2-converter.bdf'), 'utf8');

type GlyphInput = {
    code: number;
    name?: string;
    dwidth?: number;
    bbx?: [number, number, number, number];
    rows?: string[];
};

type BdfOptions = {
    font?: string;
    box?: [number, number, number, number];
    ascent?: number | null;
    descent?: number | null;
};

const A: GlyphInput = {code: 0x41, name: 'A', dwidth: 6, bbx: [3, 4, 1, -2], rows: ['E0', 'A0', 'E0', '80']};

function glyphLines({code, name = `g${code}`, dwidth = 5, bbx = [4, 3, 0, 0], rows = ['F0', '90', 'F0']}: GlyphInput) {
    return [
        `STARTCHAR ${name}`,
        `ENCODING ${code}`,
        `DWIDTH ${dwidth} 0`,
        `BBX ${bbx.join(' ')}`,
        'BITMAP',
        ...rows,
        'ENDCHAR',
    ];
}

function bdf(
    glyphs: GlyphInput[],
    {font = 'Tiny', box = [8, 10, 0, -2], ascent = 8, descent = 2}: BdfOptions = {},
): string {
    const properties = [
        ...(ascent === null ? [] : [`FONT_ASCENT ${ascent}`]),
        ...(descent === null ? [] : [`FONT_DESCENT ${descent}`]),
    ];
    return [
        'STARTFONT 2.1',
        `FONT ${font}`,
        'SIZE 10 72 72',
        `FONTBOUNDINGBOX ${box.join(' ')}`,
        ...(properties.length ? [`STARTPROPERTIES ${properties.length}`, ...properties, 'ENDPROPERTIES'] : []),
        `CHARS ${glyphs.length}`,
        ...glyphs.flatMap(glyphLines),
        'ENDFONT',
        '',
    ].join('\n');
}

describe('readBdf', () => {
    it('reads the font metrics and glyph coordinates and pixels', () => {
        const font = readBdf(fixture);

        expect(font.name).toBe('U8g2');
        expect(font.ascent).toBe(11);
        expect(font.descent).toBe(2);
        expect(font.glyphs.map((glyph) => glyph.code)).toEqual([65, 103, 1071]);
        expect(font.glyphs.map((glyph) => glyph.name)).toEqual(['0041', '0067', '042F']);
        const g = font.glyphs[1];
        expect([g.advance, g.width, g.height, g.offsetX, g.offsetY]).toEqual([5, 4, 7, 0, -2]);
        // First row of "g" is 0x70: .XXX
        expect(Array.from(g.pixels.subarray(0, 4))).toEqual([0, 1, 1, 1]);
        expect(g.pixels.length).toBe(4 * 7);
    });

    it('reduces an XLFD font name to its family and keeps other names', () => {
        const xlfd = '-Adobe-New Century Schoolbook-Medium-R-Normal--34-240-100-100-P-181-ISO10646-1';
        expect(readBdf(bdf([A], {font: xlfd})).name).toBe('New Century Schoolbook');
        expect(readBdf(bdf([A], {font: 'Tiny'})).name).toBe('Tiny');
        expect(readBdf(bdf([A], {font: '-Foundry--Weight'})).name).toBe('-Foundry--Weight');
    });

    it('keeps the STARTCHAR glyph name with whitespace collapsed', () => {
        expect(readBdf(bdf([{...A, name: 'space glyph'}])).glyphs[0].name).toBe('space glyph');
        const raw = bdf([A]).replace('STARTCHAR A', 'STARTCHAR   my   glyph  ');
        expect(readBdf(raw).glyphs[0].name).toBe('my glyph');
    });

    it('ignores glyphs whose code point is not Unicode', () => {
        const font = readBdf(
            bdf([
                {...A, code: 0x110000},
                {...A, code: -1},
                {...A, code: 0x10ffff},
                {...A, code: 0x41},
            ]),
        );
        expect(font.glyphs.map((glyph) => glyph.code)).toEqual([0x41, 0x10ffff]);
    });

    it('falls back to FONTBOUNDINGBOX when ascent or descent is missing', () => {
        const below = readBdf(bdf([A], {ascent: null, descent: null, box: [8, 10, 0, -3]}));
        expect([below.ascent, below.descent]).toEqual([7, 3]);
        const above = readBdf(bdf([A], {ascent: null, descent: null, box: [8, 10, 0, 2]}));
        expect([above.ascent, above.descent]).toEqual([12, 0]);
    });

    it('sorts glyphs by ascending code point', () => {
        const font = readBdf(bdf([{...A, code: 0x43}, {...A, code: 0x41}, {...A, code: 0x42}]));
        expect(font.glyphs.map((glyph) => glyph.code)).toEqual([0x41, 0x42, 0x43]);
    });

    it('reads CRLF text the same as LF text', () => {
        const lf = fixture.replace(/\r\n/g, '\n');
        expect(readBdf(lf.replace(/\n/g, '\r\n'))).toEqual(readBdf(lf));
    });

    it('throws BdfFormatError for text that is not a BDF font', () => {
        let caught: unknown;
        try {
            readBdf('const GFXfont x = {};');
        } catch (error) {
            caught = error;
        }
        expect(caught).toBeInstanceOf(BdfFormatError);
        expect(caught).toBeInstanceOf(Error);
        expect((caught as Error).name).toBe('BdfFormatError');
        expect((caught as Error).message).toBe('The file is not a BDF font.');
        expect(() => readBdf('')).toThrow(BdfFormatError);
    });
});
