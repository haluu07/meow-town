import type {Cat,Text} from './catalog'

// Anyone on the walkable café floor can get dressed, including Mochi and
// visiting helpers who have not yet joined the diary's permanent roster.
export const uniforms=['berry','garden','sailor','honey'] as const
export type Uniform=typeof uniforms[number]
export type Wardrobe=Partial<Record<Cat,Uniform>>
export const looks=['original',...uniforms] as const
export type Look=typeof looks[number]
export const collection:Record<Look,{name:Text,tint:string}>={
  original:{name:['Ban đầu','Original'],tint:'#ffdfa1'},
  berry:{name:['Dâu tây','Berry'],tint:'#ffc4ba'},
  garden:{name:['Vườn trà','Garden'],tint:'#b6dfb0'},
  sailor:{name:['Thủy thủ','Sailor'],tint:'#b5d9f4'},
  honey:{name:['Ong mật','Honey'],tint:'#ffdb76'},
}
export const bios:Record<Cat,{bio:Text,favorite:string,role:Text}>={
  muc:{role:['Pha cà phê','Coffee'],favorite:'heart-latte',
    bio:['Mực hay nhìn chằm chằm vào phin. Giọt cuối vừa rơi là hai tai bật dậy.','Mực stares at the coffee filter. Both ears perk up when the last drop falls.']},
  bo:{role:['Nướng bánh','Baker'],favorite:'croissant',
    bio:['Bơ ngủ gật bên lò, nhưng cứ trước tiếng chuông ba giây là mở đúng một mắt.','Bơ naps by the oven. Three seconds before the bell, exactly one eye opens.']},
  sua:{role:['Trà & matcha','Tea & matcha'],favorite:'matcha',
    bio:['Sữa đánh matcha rất êm. Xong ly nào cũng soi mặt vào lớp bọt tìm hai cái tai.','Sữa whisks without a sound, then checks each cup of foam for two little ears.']},
  cam:{role:['Đá xay','Frozen drinks'],favorite:'mango-ice',
    bio:['Cam đặt tên cho từng viên đá. Đến lúc bật máy xay lại vẫy tay chào cả bọn.','Cam names every ice cube and waves goodbye before switching on the blender.']},
  mochi:{role:['Đón khách','Host'],favorite:'bell',
    bio:['Mochi nhớ từng vị khách thích bao nhiêu đường, nhưng hay để quên bút sau tai.','Mochi remembers how much sugar everyone likes, but always loses the pencil behind one ear.']},
}
