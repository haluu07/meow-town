import type { Text,Locale } from './catalog'
import { say } from './catalog'
export const problems = {
  locked: ['Chưa mở khóa.', 'Still locked.'],
  wrong: ['Vị trí này chưa phù hợp.', 'That position doesn’t fit.'],
  missing: ['Mèo này chưa về quán.', 'This cat hasn’t joined yet.'],
  busy: ['Quầy đang làm món khác.', 'This station is busy.'],
  early: ['Món chưa xong. Còn {n} giây.', 'Not quite ready. {n} s left.'],
  occupied: ['Mỗi mèo chỉ trực một chỗ.', 'One station per cat.'],
  noStaff:['Xếp mèo vào ca trước nhé.', 'Assign a cat first.'],
  queued: ['Mèo có lịch thay ca. Nhận việc mới sẽ hủy lịch cũ.', 'This cat has a shift planned. A new job cancels it.'],
  plan: ['Cần một mèo rảnh để đổi sau khi giao.', 'Choose a free cat to switch after serving.'],
  invalid: ['Phiếu đã thay đổi. Vui lòng chọn lại.', 'The ticket changed. Choose again.'],
  stale: ['Quầy đã thay đổi. Xem lại giá nâng cấp nhé.', 'The station changed. Check the price again.'],
  price: ['Còn thiếu {n} xu.', 'You need {n} more coins.'],
  walk: ['Cần chừa đường cho khách.', 'Keep the walkway clear for guests.'],
  shopEmpty: ['Quán cũ sẽ ngừng có thu nhập khi vắng.', 'Your café will stop earning while you’re away.'],
  fishing: ['Bạn ấy đang câu cá.', 'This cat is fishing.'],
  atHome: ['Đang bày trong nhà. Cất vào kho trước nhé.', 'On display at home. Store it first.'],
  inCafe: ['Đang bày ở quán. Cất vào kho trước nhé.', 'On display at the café. Store it first.'],
  duet: ['Giao khay đôi hoặc tách khay trước nhé.', 'Serve or split the tray first.'],
  split: ['Đã tách khay. Món đã làm vẫn ở quầy.', 'Tray split. The orders are still on the counter.'],
  noPair: ['Cần hai mèo cùng trực ở quán.', 'Put two cats on the café shift.'],
  empty: ['Khoản này đã được nhận.', 'Already collected.'],
  save: ['Không ghi được bản lưu. Hãy kiểm tra dung lượng trống.', 'Couldn’t save. Check the free space on this device.'],
  conflict: ['Quán vừa thay đổi ở cửa sổ khác. Hãy mở lại.', 'The café changed in another window. Reopen it.'],
  recover: ['Bản lưu chưa đọc được. Tiến độ cũ vẫn còn trên máy.', 'Couldn’t read this save. The original is still on this device.'],
  future: ['Bản lưu thuộc phiên bản mới hơn.', 'This save belongs to a newer version.'],
  invalidSave: ['Tệp này không phải bản lưu Meow Town hợp lệ.', 'This isn’t a valid Meow Town save.'],
  failed: ['Chưa thể thực hiện. Hãy thử lại.', 'Couldn’t complete that. Try again.'],
} as const satisfies Record<string, Text>
export type Reason = keyof typeof problems
export class RuleError extends Error {
  constructor(public reason:Reason, public amount=0) { super(reason) }
  explain(locale:Locale) { return say(locale,problems[this.reason]).replace('{n}',String(this.amount)) }
}
export function check(value:unknown,reason:Reason='invalid',amount=0): asserts value {
  if(!value)throw new RuleError(reason,amount)
}
