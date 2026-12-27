// A portable build includes the same files as data URLs for double-click play.
declare global{
  interface Window{ __MEOW_FILES__?:Record<string,string> }
}
export function asset(path:string){
  return window.__MEOW_FILES__?.[path]??'./'+path
}
