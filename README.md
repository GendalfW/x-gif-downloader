# X/Twitter GIF Downloader

A Tampermonkey userscript that adds two download buttons to every GIF on X (Twitter):

- **MP4** saves the original file from X, with no quality loss.
- **GIF** converts it to a real, looping `.gif` in your browser.

![MP4 and GIF buttons in the top-right corner of a player](docs/preview.png)

*The buttons on a mock player.*

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. In Chrome, open the Tampermonkey extension details and turn on **Allow User Scripts** (older versions: turn on **Developer mode** on the extensions page).
3. Open **[x-gif-download.user.js](../../raw/main/x-gif-download.user.js)** and confirm the installation.
4. Reload X.

If the install page does not open, create a new script in Tampermonkey and paste in the contents of `x-gif-download.user.js`.

## Use

Click **MP4** or **GIF** in the top-right corner of a GIF. If Tampermonkey asks for access to `video.twimg.com`, allow it: that is where X stores the files.

| Button shows | Meaning |
| --- | --- |
| `…` | Downloading |
| `42%` | Converting to GIF |
| `✓` | Saved |
| `✗` | Failed; the MP4 opens in a new tab so you can save it manually |

## Good to know

- X stores GIFs as silent MP4 videos, so the MP4 is the best-quality copy available.
- A `.gif` is usually much larger than the MP4 and is limited to 256 colors per frame.
- Conversion can take several seconds or more, depending on the size and length of the GIF. The tab may feel slower meanwhile.
- Regular videos do not get buttons.
- The script depends on X's page markup and may need an update if X changes it.

## Privacy

Conversion happens locally. The script only requests the selected file from `video.twimg.com` and has no analytics.

## Development

The userscript is a single file with no build step. The tests run it in Chromium against a mock X page and need Node.js 20 or later:

```bash
npm install
npx playwright install chromium
npm test
```

## Credits

GIF encoding uses [gifenc](https://github.com/mattdesl/gifenc) 1.0.3 by Matt DesLauriers (MIT), bundled in the script together with its license.

## License

[MIT](LICENSE)

This project is not affiliated with X Corp. Downloaded media belongs to its owners; make sure you have the right to reuse it.
