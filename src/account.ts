import type {KeyValue} from './core/storage'

// Only the VPS build includes the account service. The standalone game
// and static hosting continue to use their original local save profiles.
declare global {
  interface Window {
    meowCloud?: {
      ready:Promise<void>
      disk:KeyValue
      validated:(slot:number,blocked:boolean)=>void
      screen:(screen:number,language:number)=>void
      openPanel:()=>void
    }
  }
}
export const cloud=window.meowCloud
