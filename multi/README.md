# Two photos at once

Two photos at once: `most: 2` tracks both pictures, each gets its own label.

Live version: https://hopop.dev/platform/en/examples/multi/?src=gh-examples

## Run

```sh
npx serve
```

Run it in this folder and open the address it prints on localhost. The camera needs HTTPS or localhost:
to try it on a phone, publish the page over HTTPS and add its domain to your key.

## Key and marker id

Get both at https://hopop.dev/platform/app/?src=gh-examples (upload a photo there to get its marker id).
Put your key in place of `lpk_...`, and your two marker ids in place of `MARKER_ID` and `MARKER_ID_2` in `index.html` (each appears twice).
Tracking more than one photo at once needs the Developer plan or higher.
