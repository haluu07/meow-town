import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import {readFileSync} from 'node:fs'

// Ship all six small subsets with the stylesheet. Otherwise first use of a
// rare Vietnamese glyph in a story can issue a font request while offline.
const embeddedFonts={
  name:'meow-local-fonts',
  enforce:'pre' as const,
  transform(source:string,id:string){
    if(!id.endsWith('/src/fonts.css'))return
    return source.replace(/url\("\/(fonts\/[\w.-]+\.woff2)"\)/g,(_,file)=>
      'url("data:font/woff2;base64,'+readFileSync('public/'+file).toString('base64')+'")')
  },
}
export default defineConfig({
  plugins: [embeddedFonts,react()],
  base: './',
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  server: { host: '127.0.0.1', port: 5273, strictPort: true },
})
