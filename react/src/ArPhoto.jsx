import { useEffect, useRef, useState } from 'react'
import { start } from '@hopop/tracker' // npm install @hopop/tracker

export function ArPhoto({ apiKey, marker }) {
  const video = useRef(null), label = useRef(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let tracker, gone = false
    start({
      key: apiKey,
      markers: [marker],
      video: video.current,
      onFrame([found]) {
        label.current.style.display = found ? 'block' : 'none'
        if (found) found.place(label.current, 320, Math.round(320 * found.aspect))
      },
    }).then((t) => (gone ? t.stop() : (tracker = t)), (e) => setError(e.message))
    return () => { gone = true; tracker?.stop() }
  }, [apiKey, marker])

  return (
    <div style={{ position: 'relative', overflow: 'hidden' }}>
      <video ref={video} muted playsInline style={{ width: '100%', display: 'block' }} />
      <div ref={label} style={{ display: 'none', border: '4px solid #1f4fd8' }}>Hello</div>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
