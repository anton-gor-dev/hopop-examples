# React component

Start in useEffect, stop on unmount. There is no live camera stage on the site for this one, only the code.

Live version: https://hopop.dev/platform/en/examples/react/?src=gh-examples

## Run

```sh
npm i && npm run dev
```

Run it in this folder and open the address it prints on localhost. The camera needs HTTPS or localhost:
to try it on a phone, publish the page over HTTPS and add its domain to your key.

## Key and marker id

Get both at https://hopop.dev/platform/app/?src=gh-examples (upload a photo there to get its marker id).
Put your key and marker id in `src/main.jsx` (`lpk_...`, `MARKER_ID`).
The component is in `src/ArPhoto.jsx`. It reuses one video element between effect runs, so under React StrictMode
the double mount in development can race; `main.jsx` does not enable StrictMode.
