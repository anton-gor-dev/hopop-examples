# Video on a photo

A clip plays on the printed picture, tap it for sound.

Live version: https://hopop.dev/platform/en/examples/video/?src=gh-examples

## Run

```sh
npx serve
```

Run it in this folder and open the address it prints on localhost. The camera needs HTTPS or localhost:
to try it on a phone, publish the page over HTTPS and add its domain to your key.

## Key and marker id

Get both at https://hopop.dev/platform/app/?src=gh-examples (upload a photo there to get its marker id).
Put your key in place of `lpk_...` and your marker id in place of `MARKER_ID` (it appears twice) in `index.html`.
Replace `clip.mp4` with your own video; the one here is a short placeholder.
