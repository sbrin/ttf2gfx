# truetype2gfx

`truetype2gfx` is a versatile TypeScript library that converts standard font files (TTF, OTF, WOFF) into formats
compatible with Adafruit_GFX. This package is ideal for developers integrating custom fonts into embedded systems using
the Adafruit_GFX or TFT_eSPI library.

Works with [opentype.js](https://github.com/opentypejs/opentype.js)

## Features

- **Font Parsing**: Supports TrueType Fonts (TTF), OpenType Fonts (OTF), and Web Open Font Format (WOFF).
- **Glyph Selection**: Automatically extracts basic ASCII glyphs (character codes 32 to 126).
- **Font Conversion**: Rasterizes vector glyphs into monochrome bitmaps suitable for Adafruit_GFX.
- **Customization**: Allows specification of desired pixel height for font scaling.
- **Output Formats**: Generates output as a `FontPack`, C/C++ header file (`.h`), or as a string.
- **BDF Conversion**: Reads a BDF bitmap font into font metrics and glyphs (`readBdf`) and converts it to an
  Adafruit_GFX header (`bdfToGfx`).
- **Browser Compatibility**: Designed for use as an ES5 module in browsers.

## Installation

Install the package using npm:

```bash
npm install truetype2gfx
```

## Usage

```
// Import the truetype2gfx module
import { truetype2gfx } from 'truetype2gfx';

async function convertFont(file, pixelHeight) {
  try {
    const output = await truetype2gfx(file, pixelHeight, 'string');
    console.log('Conversion successful:', output);
  } catch (error) {
    console.error('Conversion failed:', error);
  }
}
```

## API

### `truetype2gfx(inputFile, pixelHeight?, format?)`

Converts a font file into an Adafruit GFX-compatible font format.

#### Parameters

- `inputFile` (File): The input font file (TTF, OTF, or WOFF format)
- `pixelHeight` (number, optional): Desired font height in pixels. Defaults to 12.
- `format` ('file' | 'string' | undefined, optional): Output format
    - `'file'`: Returns a File object containing the header file
    - `'string'`: Returns the raw header file content as a string
    - `undefined`: Returns a FontPack object (default)

#### Returns

Promise that resolves to one of:

- `FontPack`: Internal font representation (when format is undefined)
- `string`: Header file content (when format is 'string')
- `File`: Header file object (when format is 'file')

### `bdfToGfx(bdfText, name?)`

Converts a BDF bitmap font to an Adafruit_GFX header.

```js
import {bdfToGfx} from 'truetype2gfx';

const {name, content} = bdfToGfx(bdfText, 'clock_font');
// content: the text of clock_font.h. Use it with display.setFont(&clock_font);
```

#### Parameters

- `bdfText` (string): The text of the BDF file.
- `name` (string, optional): The C name of the font. The default is the family name in the `FONT` line.

#### Returns

An object with these fields:

- `name` (string): The C name of the font.
- `content` (string): The text of the header file.
- `glyphCount` (number): The number of glyphs in the header.
- `byteSize` (number): The bytes of the bitmap and glyph tables on the device.

#### Rules

- The header keeps the glyphs with code points from 0 to 0xFF. Adafruit_GFX uses 8-bit character codes.
- The header has one glyph entry for each code from the first glyph to the last glyph. A code without a glyph gets an
  empty entry.
- Each glyph keeps its BDF position. `xOffset` is the BBX x offset. `yOffset` is the top of the glyph box, measured
  down from the baseline.
- The line height (`yAdvance`) is `FONT_ASCENT` + `FONT_DESCENT`.
- The function throws an error if the text is not a BDF font, if no glyph has a code point up to 0xFF, or if the
  bitmap is larger than 65535 bytes.

### `readBdf(bdfText)`

Reads a BDF bitmap font into font metrics and glyphs.

```js
import {readBdf} from 'truetype2gfx';

const font = readBdf(bdfText);
// font.name: the font family. font.glyphs: the glyphs sorted by code point.
```

#### Parameters

- `bdfText` (string): The text of the BDF file.

#### Returns

A `BdfFont` object with these fields:

- `name` (string): The font family. The default is `font`.
- `ascent` (number): The pixels above the baseline.
- `descent` (number): The pixels below the baseline.
- `glyphs` (`BdfGlyph[]`): The glyphs sorted by ascending `code`.

Each `BdfGlyph` object has these fields:

- `code` (number): The Unicode code point.
- `name` (string): The glyph name from the `STARTCHAR` line.
- `advance` (number): The advance width in pixels from the `DWIDTH` line.
- `width` (number): The BBX width in pixels.
- `height` (number): The BBX height in pixels.
- `offsetX` (number): The BBX x offset: the left edge of the box from the origin.
- `offsetY` (number): The BBX y offset: the bottom edge of the box from the baseline, y up.
- `pixels` (Uint8Array): One entry per pixel, row by row from the top. The value is 1 when the pixel is set, and
  0 when the pixel is clear.

#### Rules

- The reader keeps only glyphs with a Unicode code point. A glyph with a code point below 0 or above 0x10FFFF is
  ignored.
- The reader sorts the glyphs by ascending code.
- The reader keeps the name from the `STARTCHAR` line. Runs of whitespace become one space.
- The reader reduces an XLFD `FONT` name (`-Foundry-Family-…`) to its family field. If the family field is empty,
  the reader keeps the full name.
- If `FONT_ASCENT` or `FONT_DESCENT` is missing, the reader uses `FONTBOUNDINGBOX`: `ascent` is
  `height + yOffset`, and `descent` is `max(0, -yOffset)`.
- The reader handles LF and CRLF line endings.
- The reader throws `BdfFormatError` if the text is not a BDF font. `BdfFormatError` extends `Error`. Its `name`
  is `BdfFormatError`, and its message is `The file is not a BDF font.`.

## Debug Tools

The library includes a debug canvas renderer for visualizing the converted font:

```
import { debugCanvas } from 'truetype2gfx';
// Render font preview to a canvas element
debugCanvas(fontPack);
```

## Supported Font Formats

Only fixed width fonts (no proper variable fonts support yet).

- TrueType (.ttf)
- OpenType (.otf)
- WOFF (.woff)

## Compatibility

The generated font files are compatible with:

- AdafruitGFX
- TFT_eSPI
- many others libs

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
