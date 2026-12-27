# Debug overlay

Outlines, frame rate and losses, plus testing on a recorded clip.

Live version: https://hopop.dev/platform/en/examples/debug/?src=gh-examples

## Run

```sh
npx serve
```

Run it in this folder and open the address it prints on localhost. The camera needs HTTPS or localhost:
to try it on a phone, publish the page over HTTPS and add its domain to your key.

## Key and marker id

Get both at https://hopop.dev/platform/app/?src=gh-examples (upload a photo there to get its marker id).
Put your key in place of `lpk_...` and your marker id in place of `MARKER_ID` in `index.html`.
To test without a phone, film the printed photo, put the file next to the page and uncomment the `source` line.
