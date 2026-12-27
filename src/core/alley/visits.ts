import {guestNames,type Guest,type Text} from '../catalog'
import {barMenu,type Dish,type Task,type Wishes,ticketSteps} from './menu'
import {dayAt,levelAt} from './day'
import {artNames} from '../latte'
export {dayAt} from './day'

export const locals={
  ...guestNames,panda:['Tía','Rusty'],otter:['Dì Sen','Aunt Lotus'],alpaca:['Mây','Cloud'],
  pig:['Ủn','Bun'],penguin:['Tí Tách','Pip'],hedgehog:['Nhím Nâu','Bristle'],
} as const satisfies Record<string,Text>
export type Visitor=keyof typeof locals
export type Visit={
  who:Visitor,dish:Dish,others:[Dish,Dish],wishes:Wishes,
  request:Text,question:Text,reply:Text,yes:Text,thanks:Text,
}
function visit(who:Visitor,dish:Dish,a:Dish,b:Dish,request:Text,question:Text,reply:Text,yes:Text,thanks:Text,wishes:Wishes={}):Visit{
  return {who,dish,others:[a,b],request,question,reply,yes,thanks,wishes}
}

// The register has three plausible recommendations. Each customer can give a
// second clue in their own words. Their last line pays off the opening line.
export const visits:Visit[]=[
  visit('tho','peach','milk','warm-matcha',
    ['Nóng quá, Mochi ơi. Có trà gì mát mát, có miếng trái cây để nhai không?','It’s boiling out there, Mochi. Any cold tea with fruit I can bite into?'],
    ['Bạn thích trái gì?','Which fruit do you like?'],
    ['Đào giòn ấy. Đừng cho sữa nha.','Crunchy peach! And no milk, please.'],
    ['Chốt trà đào! Một muỗng đá thôi, để dành chỗ cho đào.','Peach tea! Just one scoop of ice. More room for peaches.'],
    ['Miếng đào cuối cùng lọt thỏm dưới đáy. Cho tớ mượn cái thìa nhé!','Last peach is hiding at the bottom. Can I borrow a spoon?'],{ice:1}),
  visit('penguin','heart-latte','matcha','black',
    ['Tớ vừa giao hàng dưới mưa. Cho tớ ôm một ly cà phê ấm, có bọt sữa nhé?','I just made a delivery in the rain. Can I warm my flippers on a foamy coffee?'],
    ['Cậu thích mặt ly thế nào?','What shall I put on the foam?'],
    ['Sữa trắng trên nền cà phê nâu. Vẽ gì xinh xinh được không?','White milk on brown coffee. Could you draw something cute?'],
    ['Một latte nóng. Vẽ tặng tớ một hình trên bọt sữa nhé!','One hot latte. Draw me something in the foam!'],
    ['Giao cả sáng, giờ mới có người giao cho tớ.','After a whole morning of deliveries, I finally got one!'],{motif:'heart'}),
  visit('pig','toast','berry','butter',
    ['Tớ làm bánh từ tinh mơ mà quên ăn sáng. Còn lát bánh mì nào nướng giòn được không?','I’ve been baking since dawn and missed breakfast. Can you toast me a slice?'],
    ['Trên bánh có gì thì ngon?','What goes on top?'],
    ['Bơ tan với mật ong. Để tớ liếm ngón tay một tí.','Melted butter and honey. The good sticky stuff.'],
    ['Một lát vàng giòn, rưới mật sau khi nướng nha.','One golden slice, honey after toasting please.'],
    ['Nghe tiếng rộp không? Tớ tìm đúng cái tiếng này cả tuần rồi!','Hear that crunch? I’ve been chasing that sound all week!']),
  visit('otter','matcha','boba','warm-matcha',
    ['Dì ngồi bán sen đến trưa. Thèm trà xanh mát, thơm sữa mà chẳng muốn nhai gì.','I’ve sold lotus flowers all morning. Something cold, green and milky, no chewy bits.'],
    ['Dì dùng trà lá hay bột ạ?','Loose leaves or powder?'],
    ['Bột xanh đánh chổi tre rồi rót lên sữa tươi, con ạ.','Whisk the green powder and pour it over fresh milk, dear.'],
    ['Ừ, matcha latte. Hai muỗng đá cho dì nhé.','Yes, an iced matcha latte. Two scoops of ice.'],
    ['Hai lớp xanh trắng như búp sen non. Dì tặng con một bông!','Green and white, just like a lotus bud. Have a flower!'],{ice:2}),
  visit('corgi','mango-ice','banana-ice','peach',
    ['Chạy ba vòng hồ rồi! Có món đá xay vàng ươm, béo thơm mùi dừa không?','Three laps around the lake! Got a golden fruit slush with coconut?'],
    ['Trái chín hay hơi xanh?','Ripe fruit or tart?'],
    ['Xoài chín ngọt, chừa mấy miếng trên mặt cho tớ nha.','Ripe mango. Save some pieces for the top.'],
    ['Xay xoài với cốt dừa nhé. Tớ đợi ngay dưới quạt.','Mango and coconut it is. I’ll be under the fan.'],
    ['Mát tới tận đuôi luôn! Mai tớ chạy bốn vòng.','Cold all the way to my tail! Four laps tomorrow.']),
  visit('soc','boba','taro','milk',
    ['Tớ cần thức để gói hạt. Có trà sữa vị truyền thống với mấy viên đen dai dai không?','I’ve got nuts to pack. Can I get classic milk tea with those chewy black pearls?'],
    ['Độ ngọt và topping thế nào?','How sweet? How much boba?'],
    ['Không khoai. Ít đường nâu, thật nhiều trân châu!','No taro. A little brown sugar and lots of pearls!'],
    ['Cho tớ 10 ml đường, ba muỗng trân châu, hai muỗng đá.','10 ml of syrup, three scoops of boba, two of ice.'],
    ['Đã đếm đủ ba muỗng. Nghề nghiệp mà, hì.','Three scoops, I counted. Force of habit!'],{syrup:10,pearls:3,ice:2}),

  visit('panda','black','mocha','milk',
    ['Trước giờ lên lớp, mình cần cà phê đậm, đắng nguyên vị, uống nóng.','I need a full, bitter coffee before class. Piping hot.'],
    ['Có thêm chút sữa không?','A little milk?'],
    ['Để nguyên vị hạt rang thôi. Kính mình đã đủ mờ rồi!','Just roasted beans. My glasses are cloudy enough!'],
    ['Một tách đen nóng. Tách nhỏ thôi nhé.','A small cup of black coffee, please.'],
    ['Tỉnh rồi. Khoan, kính mình đang ở trên mặt à?','Wide awake! Wait, have I been wearing my glasses this whole time?']),
  visit('hedgehog','pink-matcha','berry-ice','matcha',
    ['Tớ đang vẽ tranh ba màu. Có ly nào dưới đỏ, giữa trắng, trên xanh lá không?','I’m painting in three colors. Got a drink that’s red, white, then green on top?'],
    ['Màu đỏ lấy từ đâu nhỉ?','What makes the red layer?'],
    ['Dâu dầm ấy. Rót sữa rồi phủ trà xanh lên cho tớ ngắm.','Mashed berries! Milk next, then green tea so I can admire it.'],
    ['Matcha dâu nhé. Một muỗng đá để nhìn rõ ba tầng!','Strawberry matcha. One scoop of ice to keep those colors clear!'],
    ['Vẽ xong rồi! Ủa, tớ cầm ống hút thay cọ từ lúc nào vậy?','Finished! How long have I been painting with a straw?'],{ice:1}),
  visit('gau','croissant','choux','banana',
    ['Máy ảnh còn một kiểu phim. Tớ muốn chụp chiếc bánh cong như trăng non, vỏ ngàn lớp.','One photo left on this roll. I need a flaky pastry shaped like a crescent moon.'],
    ['Có nhân bên trong chứ?','Filled or plain?'],
    ['Không nhân. Cắt ra thấy từng lớp bơ mỏng là đẹp!','Plain, with all those delicate buttery layers inside.'],
    ['Đúng bánh sừng bò rồi. Để nguyên chiếc giúp tớ.','A croissant, exactly. Leave it whole for me.'],
    ['Vừa giơ máy lên đã lỡ cắn một miếng… Đành chụp trăng khuyết.','I took a bite before the shot… Now it’s a waning moon.']),

  visit('vit','lime-tea','peach','coco-matcha',
    ['Đi thuyền về khát quá. Cho tớ trà lạnh thật chua, có hạt nhỏ lốm đốm.','Just off the boat. I’d love a tart iced tea with little speckled seeds.'],
    ['Vị chua nào hợp với cậu?','Which kind of tang?'],
    ['Chanh dây vàng với một lát chanh xanh, chua gấp đôi!','Golden passion fruit and a slice of lime. Double tang!'],
    ['Cho ba muỗng đá luôn, tớ mới lên bờ mà.','Three scoops of ice. I’ve been out in that sun!'],
    ['Chua tới mức tớ kêu cạp thành chíp luôn rồi!','So tart I squeaked instead of quacking!'],{ice:3}),
  visit('alpaca','cocoa-ice','mocha','berry-ice',
    ['Quàng nhầm khăn len giữa trưa rồi… Có ly sô-cô-la đá xay nào không cà phê không?','Wore my wool scarf at noon… Is there a frozen chocolate drink without coffee?'],
    ['Có thích kem không?','Whipped cream on top?'],
    ['Có chứ, cho thật mịn như mây. Ca cao đậm nhé.','Yes, as soft as a cloud. Plenty of cocoa.'],
    ['Ca cao đá xay với một chóp kem cao nhé!','Cocoa frappé with a tall swirl of cream, please!'],
    ['Có ai bảo kem trên ly trông giống tóc tớ chưa?','Has anyone said the cream looks like my hair?']),
  visit('ech','berry','berry-tea','toast',
    ['Tớ mang bánh đi dã ngoại. Cần đế giòn, ở trên có kem và cả một vườn dâu.','For my picnic, I need a crisp pastry with cream and a garden of red berries on top.'],
    ['Trái cây tươi hay nướng cùng?','Fresh fruit or baked in?'],
    ['Dâu tươi đặt sau cùng, ba trái cho ba đứa bọn tớ.','Fresh berries go on last. Three for the three of us.'],
    ['Tart dâu, đúng rồi. Chọn ba trái chín đều nha!','A strawberry tart. Three equally ripe berries!'],
    ['Ba đứa, ba trái. Còn cái đế chia sao ta?','Three friends, three berries. How do we split the crust?']),

  visit('otter','coco-coffee','coco-matcha','milk',
    ['Sáng dì mang cả gánh sen ra chợ. Giờ cần cà phê lạnh có mùi như kẹo dừa.','A full load of flowers to market this morning. Now I need iced coffee that smells of coconut candy.'],
    ['Dì thích ngọt kiểu nào?','What kind of sweetness?'],
    ['Cốt dừa béo với sữa đặc, rồi lắc lạnh giúp dì.','Coconut and condensed milk. Shake it up with ice.'],
    ['Cà phê cốt dừa nhé con. Hai muỗng đá là vừa.','Coconut coffee, dear. Two scoops of ice.'],
    ['Mang ly này ra bến chắc mấy cô chèo đò cũng ghé con đấy.','The boat crews will see this and come straight over.'],{ice:2}),
  visit('penguin','taro','boba','berry-ice',
    ['Có ly trà sữa màu tím nào nhai vui miệng không? Tớ sắp chạy chuyến cuối.','Anything purple and milky with a nice chew? One delivery left.'],
    ['Tím từ củ hay từ quả?','Purple from a root or a fruit?'],
    ['Từ củ khoai bùi bùi. Thêm viên đen cho tớ với.','A nutty root. Add some black pearls, please.'],
    ['Trà sữa khoai môn. Hai muỗng trân châu, một muỗng đá nhé.','Taro milk tea. Two scoops of boba, one of ice.'],
    ['Giao xong đơn cuối tớ sẽ ghé trả cậu cái ly tím!','I’ll bring this purple cup back after my last delivery!'],{pearls:2,ice:1}),
  visit('tho','banana','banana-ice','coconut',
    ['Hoa cài tóc sắp héo vì tớ đi bộ xa quá. Có miếng bánh mềm, trên mặt xếp khoanh quả vàng không?','My flower is wilting after that long walk. Any soft cake topped with yellow fruit slices?'],
    ['Quả gì để tớ cắt nào?','What should I slice for you?'],
    ['Chuối chín nha, vừa dầm vào bột vừa cắt khoanh trang trí.','Ripe banana, mashed in the batter and sliced on top.'],
    ['Một miếng bánh chuối thơm lừng nào!','One fragrant slice of banana cake!'],
    ['Ăn xong có sức đi tiếp rồi. Tớ đi… lấy thêm khăn giấy.','Ready to walk again! All the way to… the napkins.']),

  visit('pig','warm-matcha','matcha','heart-latte',
    ['Tớ vừa ra khỏi kho lạnh. Có trà xanh ấm nào dịu ngọt với mật ong không?','I just stepped out of the cold room. Can I get warm green tea sweetened with honey?'],
    ['Làm thêm lớp bọt nhé?','Shall I froth some milk?'],
    ['Được á! Chổi tre đánh trà, còn bọt thì vẽ hình giúp tớ.','Please! Whisk the tea and draw in the foam for me.'],
    ['Matcha nóng nhé. Cho tớ xem tài vẽ của quán nào.','Hot matcha. Show me your milk art!'],
    ['Râu sữa rồi! Tớ trông giống mèo chưa?','Milk whiskers! Do I look like a cat yet?'],{motif:'flower'}),
  visit('corgi','milk','black','coco-coffee',
    ['Hôm nay tớ đi đạp xe. Cần cà phê đá theo kiểu quán vỉa hè, ngọt sữa đặc.','Cycling today! I need classic street-side iced coffee, sweet with condensed milk.'],
    ['Có lấy thêm dừa không?','With coconut?'],
    ['Không, chỉ cà phê với sữa đặc thôi. Khuấy đều giúp tớ.','No, just coffee and condensed milk. Give it a good stir.'],
    ['Cà phê sữa đá, ba muỗng đá nha!','Iced milk coffee, three scoops of ice!'],
    ['Đá kêu lách cách y như cái chuông xe của tớ.','That ice sounds just like my bicycle bell.'],{ice:3}),
  visit('alpaca','choux','butter','croissant',
    ['Tớ đan xong một đôi găng. Muốn thưởng mình cái bánh tròn phồng, cắn vào có nhân lạnh.','I finished knitting a pair of gloves. Time for a round puff with a cool center!'],
    ['Cậu thích nhân gì?','What filling?'],
    ['Kem tươi bơm vào giữa, đừng để chảy lên găng nha.','Cold cream piped inside. Keep my gloves clean!'],
    ['Su kem! Nướng cho phồng rồi mới bơm nhé.','Cream puff! Let it puff up before you fill it.'],
    ['Kem không dính găng. Dính hết lên mũi rồi.','None on my gloves. All of it on my nose.']),

  visit('soc','berry-tea','pink-matcha','berry-ice',
    ['Tớ ăn bánh ngấy quá. Muốn trà trong veo có dâu và lá thơm, đừng dùng sữa.','Too much cake! I’d love clear tea with berries and a fragrant leaf, no milk.'],
    ['Cậu thích lá nào?','What kind of leaf?'],
    ['Bạc hà mát lạnh, thêm dâu dầm đỏ au.','Cool mint, and bright red mashed strawberries.'],
    ['Trà dâu bạc hà. Nhớ để lá lên trên cùng nha.','Strawberry mint tea. Put the mint on last.'],
    ['Thơm thế! Suýt nữa tớ giấu cả ly vào kho hạt.','Smells so good I nearly stashed the whole thing with my nuts.']),
  visit('panda','banana-ice','mango-ice','banana',
    ['Học trò sắp tới mà mình chưa ăn sáng. Có món xay uống được, thơm chuối không?','My class starts soon and I missed breakfast. Can you blend me a banana drink?'],
    ['Thêm đường hay mật?','Sugar or honey?'],
    ['Mật ong, thêm sữa tươi rồi xay với đá.','Honey and fresh milk, blended with ice.'],
    ['Chuối mật ong, một muỗng đá để mình uống nhanh.','Honey banana shake. Just one scoop of ice so I can drink it fast.'],
    ['Kịp giờ rồi! Hôm nay các bạn nhỏ sẽ học phân số bằng quả chuối.','Just in time! We’re learning fractions with bananas today.'],{ice:1}),
  visit('gau','coconut','toast','berry',
    ['Tớ chụp bộ ảnh màu trắng. Tìm miếng bánh xốp trắng như tuyết, thơm mùi miền biển.','I’m photographing all things white. A snowy sponge cake that smells of the tropics?'],
    ['Mùi dừa phải không?','Coconut, by any chance?'],
    ['Đúng rồi, cốt dừa trong bánh, phủ kem trắng nữa.','Right, coconut milk in the cake and white cream on top.'],
    ['Bánh dừa nhé. Tớ đã chuẩn bị đĩa màu hồng.','Coconut cake please. I’ve brought a pink plate.'],
    ['Lần này tớ chụp trước rồi mới ăn, thề luôn.','This time I took a picture before eating, I swear.']),

  visit('hedgehog','mocha','cocoa-ice','heart-latte',
    ['Đang pha màu nâu sẫm. Cho tớ cà phê nóng có cả vị sô-cô-la lẫn kem trắng được không?','Mixing a deep brown. Can I have hot coffee with chocolate and white cream?'],
    ['Thích sô-cô-la kiểu gì?','What sort of chocolate?'],
    ['Khuấy ca cao vào cà phê, thêm sữa rồi phủ kem.','Stir cocoa into the coffee, then milk and cream.'],
    ['Mocha kem. Chừa lại chút màu nâu cho tớ nhìn với!','Mocha cream. Leave a little brown where I can see it!'],
    ['Đúng màu tớ cần. Tớ sẽ đặt tên màu này là “quá giờ ngủ”.','That’s my color. I’ll call it “past bedtime”.']),
  visit('vit','coco-matcha','coco-coffee','warm-matcha',
    ['Đảo nhỏ đang mùa dừa. Muốn thử trà xanh lạnh với cốt dừa và kem.','It’s coconut season on the island. I’d love cold green tea with coconut and cream.'],
    ['Có muốn hạt cà phê không?','Any coffee in that?'],
    ['Không nha, bột trà xanh đánh cho mịn là tuyệt rồi.','No thanks. Smooth whisked matcha will be perfect.'],
    ['Matcha cốt dừa, hai muỗng đá nhé.','Coconut matcha and two scoops of ice, please.'],
    ['Có cả đảo nhỏ trên mặt ly này!','There’s a little island right here on my drink!'],{ice:2}),
  visit('ech','butter','croissant','toast',
    ['Sinh nhật bạn tớ. Tớ cần bánh mềm hình vuông, ruột vàng, thơm bơ, không nhân.','A friend’s birthday! I need a buttery square of soft golden cake, no filling.'],
    ['Có trang trí gì không nhỉ?','Anything on top?'],
    ['Một miếng bơ nhỏ trên mặt thôi. Chừa chỗ cho cây nến.','Just a pat of butter. Leave room for a candle.'],
    ['Bánh bơ nha, đừng nướng giòn quá!','Butter cake please. Keep it soft!'],
    ['Cậu ấy ước gì nhỉ? Chắc cũng ước thêm một cái bánh.','What will they wish for? Probably another cake.']),

  visit('otter','berry-ice','berry-tea','pink-matcha',
    ['Hôm nay dì mang sen hồng. Có món hồng từ trên xuống dưới, xay mịn như mây không con?','Pink lotuses today! Can you blend me something pink all the way through, smooth as a cloud?'],
    ['Dì thích trái nào ạ?','What fruit do you fancy?'],
    ['Dâu tây, sữa tươi với đá xay. Thêm chút kem nhé.','Strawberries, fresh milk and crushed ice. A little cream, please.'],
    ['Ừ, dâu đá xay đấy. Đánh kem bông lên nha.','Strawberry freeze, that’s the one. Fluffy cream on top.'],
    ['Dì phải đặt ly cạnh bó sen cho hai màu hồng gặp nhau mới được.','Let me put this next to my flowers so the two pinks can meet.']),
  visit('penguin','boba','taro','peach',
    ['Hôm nay tớ đổi ca. Cho tớ trà sữa đường nâu, ít viên đen nhưng ngọt hơn mọi lần.','New route today. Brown sugar milk tea, sweeter than usual, just a little boba.'],
    ['Bao nhiêu đường thì vừa?','How much syrup is right?'],
    ['20 ml đường nâu, chỉ một muỗng trân châu thôi. Vị truyền thống nhé.','20 ml of brown sugar syrup, just one scoop of pearls. Classic flavor!'],
    ['Nhớ giúp tớ 20 ml đường, một muỗng trân châu.','Remember, 20 ml syrup and one scoop of boba.'],
    ['Một muỗng vừa khéo hết ngay trước chuyến giao đầu tiên.','One scoop, just enough for the ride to my first stop.'],{syrup:20,pearls:1}),
  visit('panda','heart-latte','warm-matcha','mocha',
    ['Mình cần một ly cà phê sữa nóng có hình trên bọt. Tiết này dạy mỹ thuật.','I need a hot milk coffee with a picture in the foam. We have art class today.'],
    ['Có thêm ca cao không?','Add cocoa?'],
    ['Không, chỉ nền cà phê và sữa thôi. Để học trò xem đường nét.','No, just coffee and milk so the class can see the lines.'],
    ['Latte nhé. Thử mẫu trong phiếu này nha.','Latte please. Try the design on this ticket.'],
    ['Mình chấm bài này mười điểm. Đừng bảo học trò nhé.','Ten out of ten. Don’t tell my students.'],{motif:'paw'}),

  visit('alpaca','warm-matcha','coco-matcha','heart-latte',
    ['Lạnh rồi. Cho tớ bát trà xanh nóng, bọt trắng như len nhé.','It’s chilly. I want a bowl of hot green tea, with foam as white as wool.'],
    ['Tớ thêm mật ong nhé?','A touch of honey?'],
    ['Ừ, ngọt dịu thôi. Tớ muốn chép hình trên bọt thành mẫu đan.','Yes, just a little. I want to knit the design you pour on top.'],
    ['Matcha nóng. Tớ đã chọn mẫu rồi đấy!','Hot matcha. I’ve picked a pattern for you!'],
    ['Tớ sẽ đan tặng quán một tấm lót ly y hệt.','I’ll knit the café a matching coaster.'],{motif:'leaf'}),
  visit('corgi','heart-latte','milk','mocha',
    ['Tớ muốn cà phê có hình vẽ. Nóng nhé, đừng cho sô-cô-la.','I’d like a coffee with a drawing on top. Hot, no chocolate.'],
    ['Vẽ trên lớp sữa chứ?','Draw it on milk foam?'],
    ['Ừ, đánh sữa thật bông. Tớ muốn chụp gửi bạn.','Yes, froth it well. I want to send a photo to a friend.'],
    ['Latte nóng nha. Mẫu vẽ tớ kẹp cùng phiếu rồi.','A hot latte. I’ve attached the design to my ticket.'],
    ['Bạn tớ nhắn lại ngay. Nó hỏi có được liếm màn hình không.','My friend wrote back. Can they lick the screen?'],{motif:'cat'}),
  visit('hedgehog','warm-matcha','matcha','pink-matcha',
    ['Tớ sắp vẽ bưu thiếp cho cả hẻm. Muốn ly trà xanh ấm có hình bọt sữa.','I’m painting postcards for the whole alley. A warm green tea with milk art, please.'],
    ['Thêm gì vào trà nhỉ?','What shall I add to the tea?'],
    ['Sữa, mật ong và chút khéo tay của cậu. Không đá.','Milk, honey and a little of your artistry. No ice.'],
    ['Matcha nóng, vẽ theo mẫu này nhé.','Hot matcha. Follow this little sketch.'],
    ['Xem này, tớ vẽ cả quán mình lên tấm đầu tiên.','Look, I painted the whole café on the very first card.'],{motif:'tulip'}),
]

export const shiftNames:Text[]=[
  ['Buổi sớm trong hẻm','First light'],['Chợ hoa đầu hẻm','Flower market'],['Lớp học vẽ','Art class'],
  ['Dã ngoại bờ sông','Riverside picnic'],['Chuyến xe chiều','Afternoon ride'],['Gió về','A cool breeze'],
  ['Mùa trái chín','Fruit season'],['Sinh nhật Cốm','Birthday treat'],['Đổi ca','Changing shifts'],['Bưu thiếp trong hẻm','Alley postcards'],
]
export function visitAt(n:number):Visit{return visits[n%visits.length]}
export function baseTasks(n:number){
  const v=visitAt(n)
  return ticketSteps(v.dish,v.wishes,Math.floor(n/visits.length))
}

// The kitchen only receives the dish and ingredients. Spoken quantities
// become an unmarked scoop or graduated pour, confirmed by the player.
export function tasksAt(n:number):Task[]{
  const v=visitAt(n),level=levelAt(n),variant=(n+dayAt(n)*7)%3
  return baseTasks(n).map(a=>{
    const task:Task={...a,precision:level}
    switch(a.job){
      case 'ice':
        task.goal=v.wishes.ice??(level?1+variant:2)
        task.portion=1;break
      case 'pearls':task.portion=1;break
      case 'syrup':task.portion=5;break
      case 'garnish':if(v.dish==='berry')task.portion=1;break
      case 'bake':
        if(level)task.goal+=(v.dish==='butter'?-1:variant-1)*1000
        break
      case 'extract':
        if(v.dish==='black'){task.portion=10;task.goal=40+variant*10}
        break
      case 'honey':case 'condense':
        if(level>=2){task.portion=5;task.goal+=5*(variant-1)}
        break
      case 'milk':case 'coconut':
        if(level>=3||v.dish==='pink-matcha'||v.dish==='cocoa-ice'){
          task.portion=10;task.goal=Math.round(a.goal/10)*10+10*(variant-1)
        }
        break
      case 'cream':
        if(level>=4){task.portion=5;task.goal=25+5*variant}
        break
    }
    return task
  })
}

// The window and the physical monitor share the exact same instructions. Add
// just the preferences that aren't already in the customer's own line.
export function confirmation(n:number,locale:'vi'|'en'){
  const v=visitAt(n),vi=locale==='vi'
  const extras:string[]=[]
  for(const task of tasksAt(n)){
    const {job,goal,portion,motif}=task
    if(job==='ice'&&!v.wishes.ice)extras.push(vi?goal+' muỗng đá':goal+' scoop'+(goal===1?'':'s')+' of ice')
    if(portion&&task.method==='pour'&&job!=='syrup'){
      const item=job==='extract'?['cà phê','coffee']:job==='condense'?['sữa đặc','condensed milk']:
        job==='cream'?['kem','cream']:job==='milk'?['sữa','milk']:job==='coconut'?['cốt dừa','coconut milk']:['mật ong','honey']
      extras.push(goal+' ml '+item[vi?0:1])
    }
    if(motif)extras.push(vi?'hình '+artNames[motif][0].toLowerCase():artNames[motif][1].toLowerCase()+' art')
    if(job==='bake'&&task.precision){
      const base=barMenu[v.dish].actions.find(j=>j.job==='bake')!.goal
      extras.push(goal<base?(vi?'vàng nhạt':'lightly golden'):goal>base?(vi?'vàng đậm':'deep golden'):(vi?'vàng đều':'evenly golden'))
    }
  }
  return v.yes[vi?0:1]+(extras.length?(vi?' Nhớ giúp tớ ':' Please make it ')+extras.join(', ')+(vi?' nhé.':'.'):'')
}
export const ticketNo=(n:number)=>String(n%99+1).padStart(2,'0')
export const orderAt=(n:number)=>barMenu[visitAt(n).dish]
// Stable on reload, different positions for the menu and guests.
function reorder<T>(values:T[],seed:number){
  const result=[...values]
  let rand=Math.imul(seed+39,2654435761)>>>0
  for(let i=result.length-1;i>0;i--){
    rand=(Math.imul(rand,1664525)+1013904223)>>>0
    const j=Math.floor(rand/4294967296*(i+1))
    ;[result[i],result[j]]=[result[j],result[i]]
  }
  return result
}
export function advice(n:number){
  const v=visitAt(n)
  return reorder([v.dish,...v.others],n+8)
}
export const lineAt=(n:number)=>reorder([n,n+1,n+2],n+2)
