# A 3D pug on your photo

The pug from the photo comes alive: walk around it, spin it with a finger, tap it to play. Built with three.js.

Live version: https://hopop.dev/platform/en/examples/three/?src=gh-examples

## Run

```sh
npx serve
```

Run it in this folder and open the address it prints on localhost. The camera needs HTTPS or localhost:
to try it on a phone, publish the page over HTTPS and add its domain to your key.

## Key and marker id

Get both at https://hopop.dev/platform/app/?src=gh-examples (upload a photo there to get its marker id).
Put your key in place of `lpk_...` and your marker id in place of `MARKER_ID` (it appears twice) in `index.html`.

The pug is built in code: there is no model file to load.

- `pug-model.js`: shapes, fur, bones
- `pug.js`: behaviour and gestures (drag to turn, pinch to resize, tap to play)
- `effects.js`: sparkles and hearts

These three modules are CC0. three.js 0.184.0 is loaded from cdn.jsdelivr.net through an import map.
