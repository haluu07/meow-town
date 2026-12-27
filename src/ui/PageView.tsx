import {CrewPage} from './Crew'
import {AlleyPage} from './alley/AlleyPage'
import {BaristaPage,BarBook,BarHelp,BarPlan} from './Barista'
import {RushPage,RushBook,RushRules} from './Rush'
import {type Page} from './game'
import {Safe,Stats,Upgrade,WeatherPage,TicketPage,OrderPage} from './Orders'
import {StaffPage,Profile} from './Staff'
import {Duet,MemoryStamp} from './Duet'
import {SettingsPage,Support,SaveManager} from './Settings'
import {Diary,Story,Keepsake} from './Diary'
import {Decor} from './Decor'
import {Camera} from './Camera'
import {Mail,Letter,Card} from './Mail'
import {Booth,Rolls} from './Booth'
import {Neighborhood,Bakery,Garden,Pond,Room} from './Neighborhood'
export function PageView({page:p}:{page:Page}){
  switch(p.id){
    case 'alley':return <AlleyPage/>
    case 'crew':return <CrewPage/>
    case 'barista':return <BaristaPage/>
    case 'barBook':return <BarBook/>
    case 'barHelp':return <BarHelp/>
    case 'barPlan':return <BarPlan/>
    case 'rush':return <RushPage stage={p.stage}/>
    case 'rushHelp':return <RushRules stage={p.stage}/>
    case 'rushBook':return <RushBook stage={p.stage}/>
    case 'settings':return <SettingsPage/>
    case 'support':return <Support/>
    case 'data':return <SaveManager/>
    case 'weather':return <WeatherPage/>
    case 'safe':return <Safe/>
    case 'stats':case 'kitchen':return <Stats menuFirst={p.id==='kitchen'}/>
    case 'ticket':return <TicketPage id={p.ticket} recipe={p.recipe}/>
    case 'order':return <OrderPage id={p.order}/>
    case 'upgrade':return <Upgrade slot={p.slot}/>
    case 'staff':return <StaffPage focus={p.focus} pick={p.pick}/>
    case 'profile':return <Profile cat={p.cat}/>
    case 'duet':return <Duet/>
    case 'stamp':return <MemoryStamp value={p.memory} miss={p.miss}/>
    case 'mail':return <Mail/>
    case 'rolls':return <Rolls/>
    case 'booth':return <Booth key={p.guest} guest={p.guest}/>
    case 'letter':return <Letter guest={p.guest}/>
    case 'postcard':return <Card guest={p.guest} earned={p.earned}/>
    case 'book':return <Diary initial={p.pair} album={p.memories}/>
    case 'story':return <Story key={p.pair+p.chapter} pair={p.pair} chapter={p.chapter}/>
    case 'memory':return <Keepsake pair={p.pair} chapter={p.chapter} first={p.first}/>
    case 'decor':return <Decor initial={p.item}/>
    case 'camera':return <Camera/>
    case 'map':return <Neighborhood/>
    case 'bakery':return <Bakery/>
    case 'garden':return <Garden/>
    case 'pond':return <Pond/>
    case 'room':return <Room/>
  }
}
