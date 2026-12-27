// Shared authored content only. The Godot project runs without Node or JavaScript.
import {copyFile,mkdir,writeFile} from 'node:fs/promises'
import {catIds,staff,catQuotes} from '../src/core/catalog'
import {barMenu,bins,steps,zones,zoneNames,workers,specialty,shelves,dishes,talents} from '../src/core/alley/menu'
import {visits,locals,shiftNames} from '../src/core/alley/visits'
import {patterns,guides,artNames} from '../src/core/latte'
import {portraits} from '../src/art/baristaCat'
const out='godot/'
const ids=[...new Set([
  'alley-bar','alley-pantry','alley-window','barista-morning',
  ...catIds.flatMap(c=>[c,'side-'+c,'back-'+c]),...dishes,
  ...Object.keys(locals),...Object.keys(bins).map(b=>'bin-'+b),
  'hello','coin','bell','tray','diary','cats','machine','oven','lantern','bloom','gift','fish-bo','radio','phin','mail','lucky','chalk','flowers-bo','camera','teahouse'
])]
const props={staff,catQuotes,catIds,visits,locals,shiftNames,barMenu,bins,steps,zones,zoneNames,workers,specialty,shelves,dishes,talents,patterns,guides,artNames,portraits}
for(const dir of ['art','music','data'])await mkdir(out+dir,{recursive:true})
for(const id of ids)await copyFile('public/art/'+id+'.webp',out+'art/'+id+'.webp')
for(const name of ['alley','bell','clack','ice','lock','meow','page','pop','pour','rain','shake'])await copyFile('public/audio/'+name+'.mp3',out+'music/'+name+'.mp3')
await copyFile('public/meow-192.png',out+'art/icon.png')
await writeFile(out+'data/cafe.json',JSON.stringify(props,null,1)+'\n')
console.log('Godot data:',ids.length,'images,',visits.length,'visits,',dishes.length,'dishes')
