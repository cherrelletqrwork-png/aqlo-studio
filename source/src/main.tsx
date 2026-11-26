import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const fl = document.createElement('link')
fl.rel = 'stylesheet'
fl.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,500&family=Hanken+Grotesk:wght@400;500;600;700&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,500&family=Fraunces:ital,wght@0,400;0,600;0,700;1,500&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,500&family=DM+Serif+Display:ital@0;1&family=Italiana&family=Libre+Caslon+Text:ital,wght@0,400;0,700;1,400&family=Space+Grotesk:wght@400;500;600;700&family=Syne:wght@400;500;600;700;800&family=Josefin+Sans:ital,wght@0,400;0,600;0,700;1,500&family=Montserrat:ital,wght@0,400;0,500;0,600;0,700;0,800;1,500&family=Outfit:wght@300;400;500;600;700;800&family=Unbounded:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&family=Pinyon+Script&family=Great+Vibes&family=Allura&family=Alex+Brush&family=Parisienne&family=Tangerine:wght@400;700&family=Italianno&family=Mrs+Saint+Delafield&display=swap'
export const fontsCss = new Promise<void>(res => { fl.onload = () => res(); fl.onerror = () => res(); setTimeout(res, 8000) })
;(window as any).__fontsCss = fontsCss
document.head.appendChild(fl)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
