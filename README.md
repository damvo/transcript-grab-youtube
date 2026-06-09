# Transcript Grab for YouTube

Firefox extension to copy YouTube video transcripts to clipboard in one click.

## Features

- **One-click grab** - Blue button next to Subscribe, or toolbar icon
- **Fast API extraction** - Uses YouTube's captionTracks API directly
- **Fallback support** - DOM scraping if API fails
- **Timestamps included** - Format: `(0:00) text`
- **Zero data collection** - No analytics, no external servers

## Install

[Get it on Firefox Add-ons](https://addons.mozilla.org/firefox/addon/transcript-grab-for-youtube/)

## How it works

1. Extracts `captionTracks` from YouTube's player response
2. Fetches transcript via timedtext endpoint with `fmt=json3`
3. Falls back to scraping visible transcript panel if API fails

## Usage

1. Open any YouTube video with captions
2. Click the blue "Grab Transcript" button (next to Subscribe)
3. Or click the extension icon in toolbar
4. Transcript is copied to clipboard

## Building

No build process required. Plain JavaScript.

To test locally:
1. Go to `about:debugging#/runtime/this-firefox`
2. Click "Load Temporary Add-on"
3. Select `manifest.json`

## License

MIT
