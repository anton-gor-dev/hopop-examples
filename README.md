# Live Tracker examples

Image tracking for the web: your page finds a printed photo in the phone camera and puts video, HTML or 3D on it.
The engine is proprietary and hosted: the free plan has 10 photos and 5,000 views a month and shows a small badge.
The engine and your photos load from hopop.dev; the code of these examples is MIT.

Try without a key: https://hopop.dev/platform/try/?demo=pug&src=gh-examples

## Quick start

1. Get a key and upload a photo at https://hopop.dev/platform/app/?src=gh-examples
2. Pick a folder, put your key and marker id in place of `lpk_...` and `MARKER_ID`
3. In that folder run `npx serve` (for `react/`: `npm i && npm run dev`) and open it on localhost

The smallest page:

```html
<video id="camera" muted playsinline style="width: 100%"></video>
<script type="module">
  import { start } from 'https://hopop.dev/sdk/live-tracker.js'
  start({
    key: 'lpk_...',
    markers: ['MARKER_ID'],
    video: document.querySelector('#camera'),
    onFrame: (found) => found.length && console.log('photo in view', found[0].corners),
  })
</script>
```

With a bundler: `npm install @hopop/tracker`, then `import { start } from '@hopop/tracker'`.

The key is used in the browser, so visitors can see it; the domain list of the key limits where it works.

## Examples

| Folder | What it shows | On hopop.dev |
| --- | --- | --- |
| [`video/`](video/) | A clip plays on the printed picture, tap it for sound. | [open](https://hopop.dev/platform/en/examples/video/?src=gh-examples) |
| [`card/`](card/) | Ordinary HTML placed on the photo with found.place. | [open](https://hopop.dev/platform/en/examples/card/?src=gh-examples) |
| [`three/`](three/) | The pug from the photo comes alive: walk around it, spin it with a finger, tap it to play. Built with three.js. | [open](https://hopop.dev/platform/en/examples/three/?src=gh-examples) |
| [`aframe/`](aframe/) | An animated scene in HTML tags, no JavaScript of your own. | [open](https://hopop.dev/platform/en/examples/aframe/?src=gh-examples) |
| [`multi/`](multi/) | Two photos at once: `most: 2` tracks both pictures, each gets its own label. | [open](https://hopop.dev/platform/en/examples/multi/?src=gh-examples) |
| [`debug/`](debug/) | Outlines, frame rate and losses, plus testing on a recorded clip. | [open](https://hopop.dev/platform/en/examples/debug/?src=gh-examples) |
| [`react/`](react/) | Start in useEffect, stop on unmount. | [code](https://hopop.dev/platform/en/examples/react/?src=gh-examples) |

## Use it from a coding agent (MCP)

Live Tracker has a remote MCP server (Streamable HTTP):

```
https://hopop.dev/sb/functions/v1/mcp?product=tracking
```

It needs the header `Authorization: Bearer lpm_...`. Create this agent key in the dashboard
(it is not the `lpk_` key that goes into your page). For example, in Claude Code:

```sh
claude mcp add --transport http live-tracker "https://hopop.dev/sb/functions/v1/mcp?product=tracking" \
  --header "Authorization: Bearer lpm_..."
```

| Tool | What it does |
| --- | --- |
| `tracking_overview` | Plan, views used and left this month, badge state, keys with their domains, photo markers |
| `get_marker` | One marker: the image itself, size, quality and a test page |
| `add_key_domain` | Allows one more site for a key |
| `set_key_domains` | Replaces the whole list of sites of a key |
| `rename_marker` | Renames a marker |
| `get_embed_code` | A complete HTML page with your key and marker ids (card, video, three, aframe or debug) |
| `get_api_reference` | Short reference of the JavaScript library |

The server cannot create accounts or keys, upload or delete photos, or pay: do that in the dashboard.

In the official MCP Registry it is listed as
[`dev.hopop/live-tracker`](https://registry.modelcontextprotocol.io/v0.1/servers?search=dev.hopop/live-tracker).

## What it does not do

- No world tracking (SLAM, surfaces)
- No face or hand tracking
- Curved and cylindrical targets are not released

It tracks flat images, one at a time, or up to 4 on the Developer plan and higher.

## Links

- [API reference](https://hopop.dev/platform/en/api/?src=gh-examples)
- [Guides](https://hopop.dev/platform/en/guides/?src=gh-examples)
- [Pricing and current limits](https://hopop.dev/platform/en/pricing/?src=gh-examples)
- [npm: @hopop/tracker](https://www.npmjs.com/package/@hopop/tracker)

## License

The example code is MIT, see [LICENSE](LICENSE); the pug modules in `three/` are CC0. Assets are listed in [ASSETS.md](ASSETS.md).
The Live Tracker library and engine are not open source: they are used with a key under the
[Terms of Service](https://hopop.dev/platform/en/terms/).
