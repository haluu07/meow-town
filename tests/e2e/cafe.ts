import { test as base,expect,type Page,type Locator } from '@playwright/test'
import {scenario} from '../fixtures/cafe'
import type {GameState} from '../../src/core/types'
import type {Slot} from '../../src/core/catalog'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

type Setup={
  save?:GameState|string,backup?:string,url?:string,realtime?:boolean,reduce?:boolean,large?:boolean,
}
export const portable=pathToFileURL(resolve(process.env.MEOW_TRIAL==='counter'?'tmp/crew/counter':process.env.MEOW_TRIAL?'tmp/crew/candidate':'release','Meow Town.html')).href
export class Café {
  constructor(public page:Page){}
  async open(kind?:string,opts:Setup={}){
    const p=this.page
    if(!opts.realtime){
      await p.clock.install({time:new Date('2026-12-26T00:00:00Z')})
      await p.clock.pauseAt(new Date('2026-12-26T00:00:02Z'))
    }
    const state=opts.save??(kind?scenario(kind):undefined)
    if(typeof state==='object'){
      state.opts.reduce=opts.reduce??true
      state.opts.large=opts.large??false
    }
    if(state!==undefined||opts.backup!==undefined)await p.addInitScript(({state,backup,protocol})=>{
      if(window!==window.top||location.protocol!==protocol||sessionStorage.getItem('seeded'))return
      sessionStorage.setItem('seeded','1')
      if(typeof state==='object'){
        const offset=Date.now()-state.lastWall
        state.lastWall+=offset
        localStorage.setItem('meow-town.save',JSON.stringify(state))
      }else if(state!==undefined)localStorage.setItem('meow-town.save',state)
      if(backup!==undefined)localStorage.setItem('meow-town.safe',backup)
    },{state,backup:opts.backup,protocol:new URL(opts.url??'/','http://127.0.0.1/').protocol})
    const response=await p.goto(opts.url??'/')
    if(response)expect(response.ok()).toBeTruthy()
    await this.ready()
  }
  async ready(){
    await this.page.locator('.town').waitFor()
    await this.page.evaluate(()=>document.fonts.ready)
  }
  async cached(){
    await expect.poll(()=>this.page.evaluate(()=>navigator.serviceWorker?.controller?.state),{timeout:15000}).toBe('activated')
  }
  async reload(){await this.page.reload();await this.ready()}
  at(id:string):Locator{return this.page.getByTestId(id)}
  get panel(){return this.page.locator('.modal:not([inert]) .panel')}
  get prompt(){return this.page.getByRole('alertdialog')}
  async accept(){await this.prompt.getByRole('button').last().click()}
  async decline(){await this.prompt.getByRole('button').first().click()}
  async close(){await this.panel.locator('button.close').click()}
  async back(){await this.page.keyboard.press('Escape')}
  async go(...ids:string[]){for(const id of ids)await this.at(id).click()}
  async tap(...ids:string[]){for(const id of ids)await this.at(id).tap()}
  async wait(ms:number){await this.page.clock.fastForward(ms);await this.page.clock.runFor(225)}
  async state():Promise<GameState>{return this.page.evaluate(()=>JSON.parse(localStorage.getItem('meow-town.save')!))}
  async ticket(slot:Slot,food?:string){
    const openList=async()=>{if(slot!=='bakery')await this.go('staff','staff-orders-toggle')}
    await openList()
    const {queue}=await this.state()
    let target=queue.find(q=>q.slot===slot)
    if(!target){
      const old=queue.find(q=>(q.slot==='bakery')===(slot==='bakery'))!
      await this.go('guest-'+old.id,'reroll')
      await openList()
      target=(await this.state()).queue.find(q=>q.slot===slot)
    }
    expect(target).toBeTruthy()
    await this.go('guest-'+target!.id)
    if(food&&await this.at('food-'+food).count())await this.go('food-'+food)
  }
  async start(slot:Slot,food?:string){
    await this.ticket(slot,food);await this.go('start-food')
    const order=(await this.state()).station[slot].order
    expect(order).toBeTruthy()
    if(food)expect(order!.food).toBe(food)
    return order!
  }
  async sell(slot:Slot,food?:string){
    const order=await this.start(slot,food)
    await this.wait(order.seconds*1000)
    await this.go('station-'+slot)
    expect((await this.state()).paid[order.id].amount).toBe(order.price)
  }
  async download(id:string){
    const [file]=await Promise.all([this.page.waitForEvent('download',{timeout:6000}),this.go(id)])
    expect(await file.failure()).toBeNull()
    const bytes=await readFile(await file.path())
    return {file,bytes}
  }
}
export const test=base.extend<{cafe:Café}>({
  cafe:async({page},use)=>{
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.message.slice(0,250)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
    page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url().slice(0,120))})
    await use(new Café(page))
    expect(errors).toEqual([])
  },
})
export {expect}
