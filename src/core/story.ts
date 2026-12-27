import type { Cat, StoryPair, Text } from './catalog'

export interface Line {
  who: Cat|null
  body: Text
}
type Chapter = { title: Text, lines: Line[] }
const line = (who: Cat|null, vi: string, en: string):Line => ({who, body:[vi,en]})
const page = (vi:string, en:string, ...lines:Line[]):Chapter => ({title:[vi,en],lines})

export const stories: Record<StoryPair,Chapter[]> = {
  'bo-muc': [
    page('Hai chiếc tạp dề','Two aprons',
      line(null, 'Bơ hắt xì. Một đám mây bột trắng bay thẳng vào bụng Mực.', 'Bơ sneezed. A tiny cloud of flour landed right on Mực’s belly.'),
      line('bo','Tớ vừa lau rồi. Giờ nó… to gấp đôi.','I wiped the spot. It’s… twice as big now.'),
      line('muc','Ừ. Hình con cá đấy.','Mm. Looks like a fish.'),
      line(null,'Mực lục hộp chỉ, cắt hai miếng vải hình cá. Một miếng che vết bột. Miếng kia, Mực đặt vào tay Bơ.','Mực found some scraps and cut out two fish. One covered the flour. The second went into Bơ’s paw.'),
      line('bo','Áo tớ có bẩn đâu?','But my apron’s clean?'),
      line('muc','Cá đi theo đàn mà.','Fish swim in schools.')),
    page('Thừa một cái ghế','One extra stool',
      line(null,'Hôm nay hẻm mất điện. Quán còn đúng một cái ghế ngoài chỗ mát.','The power went out. Only one stool was in the shade.'),
      line('bo','Cậu ngồi đi. Tớ phải trông lò.','Sit down. I need to watch the oven.'),
      line('muc','Lò điện mà.','It’s an electric oven.'),
      line(null,'Hai đứa đứng nhìn nhau hết một tuần trà. Rồi Bơ mang ghế vào, kê khay bánh lên, kéo Mực ngồi bệt xuống thềm.','They stared at each other until the tea went cold. Bơ set the tray on the stool and pulled Mực down onto the step.'),
      line('bo','Đấy. Vậy là còn thừa một cái ghế cho bánh.','See? A whole extra stool for the cake.')),
    page('Cá bơi về nhà','Swimming home',
      line(null,'Sau nhiều ca, đường chỉ trên miếng vá của Mực bắt đầu tuột.','After many shifts, a thread on Mực’s patch came loose.'),
      line('muc','Hình như cá nhà tớ sắp đi xa.','Looks like my fish is off on a trip.'),
      line(null,'Sáng sau, cá đã bơi sang túi áo Bơ. Trên bàn là hai chiếc tạp dề mới, mỗi chiếc có nửa con sóng.','By morning it had swum into Bơ’s pocket. On the table were two new aprons, each with half a wave.'),
      line('bo','Đứng sát lại chút. Thêm chút nữa.','A little closer. A tiny bit more.'),
      line(null,'Hai chiếc bụng tròn chạm nhau. Sóng liền một dải. Con cá vừa hay có đường về.','Two round bellies touched. The waves joined. Their fish had a way home.')),
  ],
  'bo-sua': [
    page('Hạt gì đấy?','What did we plant?',
      line(null,'Bên cửa bếp có cái lon sữa cũ. Sữa đục lỗ dưới đáy. Bơ mang đến một nắm đất.','Sữa punched holes in an old milk tin by the window. Bơ brought a pawful of soil.'),
      line('sua','Tớ gieo rồi. Từ mai tụi mình thay nhau tưới nhé.','I planted it. Let’s take turns watering it.'),
      line('bo','Cây gì thế?','What is it?'),
      line('sua','Tớ cũng đang chờ nó tự giới thiệu.','I’m waiting for it to introduce itself.'),
      line(null,'Cả hai ngồi chờ. Đến giờ đóng quán, đất vẫn chưa lên tiếng.','They sat and waited. By closing time the soil still hadn’t said a word.')),
    page('Ô cho mầm nhỏ','A little umbrella',
      line(null,'Đêm qua mưa lớn. Mầm xanh đầu tiên nghiêng hẳn sang bên.','It poured last night. The first green shoot was leaning sideways.'),
      line('bo','Này Sữa, mượn ô được không?','Can I borrow your umbrella, Sữa?'),
      line(null,'Sữa đưa chiếc ô giấy bé xíu vẫn cắm trên ly trà đào. Bơ che nó trên cái lon.','Sữa handed over a tiny paper parasol from a glass of peach tea. Bơ stuck it in the tin.'),
      line('sua','Nắng thì sao?','What if the sun comes out?'),
      line('bo','Thì đổi ca. Tớ đứng làm bóng cây.','We’ll switch shifts. I’ll be the shade.')),
    page('Vị của mùa hè','The taste of summer',
      line(null,'Sáng nay chẳng cần hỏi nữa. Mùi lá bạc hà bò từ bậu cửa đến tận quầy pha chế.','At last they had an answer. The scent of mint crept all the way to the coffee bar.'),
      line('sua','Chào cậu. Cậu thơm thật.','Hello, little one. You smell lovely.'),
      line(null,'Bơ thêu từng chiếc lá lên hai chiếc tạp dề. Sữa rót hai cốc trà và một cốc nước lọc.','Bơ stitched green leaves onto their aprons. Sữa poured two iced teas and a glass of water.'),
      line('bo','Có khách à?','Company?'),
      line('sua','Ừ. Ngồi cạnh cửa sổ mấy tuần rồi.','Yes. Our friend by the window. Been here for weeks.')),
  ],
  'cam-muc': [
    page('Cái đuôi ngoài hiên','A tail in the rain',
      line(null,'Một vệt nước nhỏ vắt qua thềm. Ngoài mép mái, có cái đuôi cứ nhúc nhích.','A wet trail crossed the step. A tail twitched just beyond the eaves.'),
      line('cam','Khách mới! Mình mang khăn ra nhé?','A new customer! Shall I bring a towel?'),
      line('muc','Khoan. Cái đuôi trông quen lắm.','Wait. I know that tail.'),
      line(null,'Cam nhìn xuống. Đúng là đuôi mình. Nhưng trong giỏ xe cạnh đó, một bạn Sóc hắt hơi.','Cam looked down. His own tail. Then a squirrel sneezed in the bicycle basket.'),
      line('cam','Thấy chưa. Tớ biết ngay mà.','See? I knew it.')),
    page('Chỗ ngồi cạnh mưa','A seat by the rain',
      line(null,'Sóc là người đưa thư. Cả túi thư khô cong, còn Sóc ướt như vừa đi bơi.','The squirrel delivered mail. Every letter was dry. The squirrel was soaked.'),
      line('muc','Trú ở đây đến lúc tạnh nhé.','Stay here until it clears.'),
      line('cam','Tớ có ghế sát cửa. Nghe mưa ở đây hay lắm.','Take my window seat. The rain sounds great here.'),
      line(null,'Ba đứa thử gõ nhịp mưa bằng thìa cà phê. Đến lúc mưa ngớt, ngoài hiên vẫn còn tiếng lộp bộp.','The three tapped along to the rain with coffee spoons. The patter carried on after the rain stopped.'),
      line('muc','Đó là bụng Cam.','That’s Cam’s tummy.')),
    page('Lá thư không số nhà','A letter without a number',
      line(null,'Sóc quay lại với một lá thư. Nơi nhận ghi “Hai chiếc bụng ở cuối hẻm”.','The squirrel returned with a letter addressed to “Two round bellies at the end of the alley.”'),
      line('cam','Sao cậu tìm ra được?','How did you know where to go?'),
      line(null,'Sóc chỉ cười. Trong phong bì có hai miếng vải xanh thêu hạt mưa và một tờ giấy gấp tư.','The squirrel grinned. Inside were two patches embroidered with raindrops and a folded note.'),
      line('muc','“Lần tới trời nắng, cho mình ghé nữa nhé?”','“Can I visit on a sunny day too?”'),
      line(null,'Cam treo hai chiếc tạp dề mới cạnh cửa. Mực lẳng lặng đặt thêm một cái thìa lên bàn.','Cam hung up the new aprons. Mực quietly put a third spoon on the table.')),
  ],
}
export const rewardNames:Text[] = [
  ['Ảnh kỷ niệm','Keepsake photo'],['Khung ảnh','Photo frame'],['Tạp dề đôi','Matching aprons'],
]
export const pairTitles:Record<StoryPair,Text> = {
  'bo-muc':['Vệt bột trắng','The flour spot'],
  'bo-sua':['Vườn bên cửa sổ','Windowsill garden'],
  'cam-muc':['Khách trú mưa','A rainy visitor'],
}
export const frameNames:Record<StoryPair,Text> = {
  'bo-muc':['Cá nhỏ','Little fish'], 'bo-sua':['Chồi non','Sprouts'], 'cam-muc':['Mưa rào','Raindrops'],
}

