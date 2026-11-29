# Hoàn thiện VFX A, S, Phōtokrystos và Marchosias

Ngày kiểm tra: 29/11/2026. Không commit, push, tạo nhánh, reset, checkout hay stash. Không dùng thêm agent trong lượt này.

## 1. Đã làm tới đâu khi tiếp quản

Antigravity đã viết phần lớn renderer và móc hiệu ứng cho cả ba nhóm, tạo 5 PNG cho khiên/minion Marchosias, thêm cache và dòng FEAT. Trong thư mục recovery cũng đã có các sửa tiếp nối và QA từng phần. Báo cáo tổng `misc/vfx-swarm-report.md` còn thiếu. Bài đo tải recovery cũ chỉ còn 55 cầu khi kết thúc nên chưa chứng minh được cấu hình 80 cầu yêu cầu.

Giữ bộ Sword PNG đã có, thân lục giác xanh của Marchosias, dáng và bảng màu Spirit/Phōtokrystos. Không đổi sát thương, hitbox, tốc độ, thời gian chiêu, hồi chiêu, âm thanh hoặc nút skill. Không sửa Joker của Goliath, D/F/G hay renderer của sigil khác.

Phần hoàn thiện hiện có gồm sửa chữ Unicode, cache sprite, RNG hình ảnh riêng, đồng hồ mô phỏng, giới hạn pool và dọn khi restart/menu/kết thúc. Các timestamp Vine/Spinner/Blood Arrow được tách giữa gameplay và hình ảnh để tránh lệch sau pause. Lượt chốt này sửa thêm rung BTM/Finale thành 5px trong 180ms và chặn rung khi giảm chuyển động; đưa lớp va chạm A lên sau thân quái để thấy lóe trúng, trước tàu và pass đạn địch cuối.

## 2. Phong cách chung

| Phần | Màu | Nhịp |
|---|---|---|
| Thunder Orbs | Cyan, lam, trắng; vàng cho cầu phòng thủ | Khóa, lóe va chạm ngắn, mảnh/tia tan |
| Libra | Đỏ huyết, hồng sẫm, vàng nhạt | Tụ và khóa, mũi tên xuyên, hoa/vũng máu |
| Spirit | Hồng tím, cyan, tinh thể | Triệu hồi, Finale tụ lực, Spinner bùng và tan |
| Phōtokrystos | Xanh nguyên sơ, vàng, trắng ngà | Nghi thức, quét sáng, dây leo và kết giới |
| Marchosias | Sắt tối, linh hỏa xanh ngọc, cam than hồng | Rèn kiếm, khiên nứt/tái tạo, mưa kiếm đúng nhịp |

Không thêm chớp trắng toàn màn hình. Giữ vị trí các lời gọi cảnh báo; không thay bán kính cảnh báo thật. Đạn địch có pass cuối, phía trên các lớp mới.

## 3. Kiểm kê sự kiện

Các bảng ghi hiện trạng đã tìm thấy và việc hoàn thiện. “Giữ” nghĩa là hiệu ứng đã có và tiếp tục dùng; “sửa/thêm” là đã làm trong bộ thay đổi hiện tại. Không còn sự kiện tối thiểu nào thiếu renderer hoặc móc hình ảnh qua kiểm kê mã. Ảnh từng trạng thái ở mục 5; các ảnh debug cưỡng bức trạng thái hình ảnh không thay thế kiểm thử đường đi gameplay thật.

### Skill A và Libra

| Sự kiện | Hiện trạng lúc kiểm kê | Đánh giá | Kết quả |
|---|---|---|---|
| Kích hoạt A | Vòng sét, nhánh điện, tiêu đề | Hiệu ứng có, chữ bị lỗi | Sửa chữ và timestamp riêng cho hình ảnh |
| Cầu bay quanh tàu | Sprite cầu có lõi sao và điện xanh | Ổn | Giữ nguyên, tái sử dụng state đồ họa |
| Cầu vàng phòng thủ | Cầu vàng, khiên lục giác xoay | Ổn | Giữ nguyên |
| Khóa mục tiêu | Vòng khóa và tia điện | Ổn | Giữ nguyên, RNG hình ảnh riêng |
| Cầu đuổi, đuôi | Đường đi lịch sử bằng số trên từng cầu | Ổn | Giữ nguyên |
| Trúng địch | Shock ring, flash sao, tia điện | Ổn | Giữ nguyên |
| Sát thương chuẩn | Chém chữ thập có lõi trắng | Ổn | Giữ nguyên, tắt lớp phụ khi đổi sang giảm chuyển động |
| Vỡ 16 mảnh | Tia 16 hướng cùng các mảnh logic hiện có | Ổn | Giữ nguyên |
| Mảnh bay | Sprite shard trong fx.js | Ổn | Điều phối soát file dùng chung |
| Mảnh trúng | Tia nhỏ 75ms | Ổn | Giữ nguyên |
| Rift mở | Scale bật mở 220ms, snap glow | Ổn | Điều phối soát fx.js |
| Rift tồn tại | Void PNG, cạnh rách và sprite glow | Ổn | Điều phối soát fx.js |
| Rift hút đạn | Chuyển động đạn thật, mote | Ổn | Điều phối soát fx.js và móc nuốt |
| Rift nuốt đạn | Ring co, tia hút vào tâm | Ổn | Giữ nguyên hook |
| Rift khép | Co lại trong 280ms cuối | Ổn | Điều phối soát fx.js |
| Địch chậm trong Rift | Ba gông cung quanh địch | Ổn | Giữ nguyên |
| Rift DoT | Vòng tick và đường năng lượng | Ổn | Giữ nguyên |
| Rift chain lightning | Tia phân nhánh và flash ở đích | Ổn | Giữ nguyên, RNG hình ảnh riêng |
| Hy sinh cầu đỡ đòn | Khiên vàng và sét nối về tàu | Ổn | Giữ nguyên |
| Nguyền kẻ tấn công | Vòng vàng tím và gai | Dùng lẫn clock gameplay và FX | Tách clock hình ảnh qua hook có sẵn |
| Cầu bị Sword chém | Hai nửa cầu tách ra, vệt chém | Màu chưa theo Libra, vẫn tách mạnh khi reduced | Sửa màu huyết và giảm độ tách khi reduced |
| Skin Libra | Cầu cyan/vàng được phủ huyết | Ổn | Giữ nguyên |
| Vũng máu | Sprite ink wash, vòng loang và giọt | Có nhưng không dọn trong reset VFX | Thêm dọn vào reset |
| Astral Pierce | Lưỡi lance và đuôi định hướng | Ổn | Giữ nguyên |
| Blood Arrow cộng stack | Vòng huyết và tia kéo lên | Ổn | Giữ nguyên |
| Blood Arrow tụ 0,5s | Vòng co và cung hướng tới đích | Dùng timestamp wall clock trộn FX clock | Tách mốc thời gian hình ảnh trên từng arrow |
| Mũi lớn, mũi nhỏ bay | Hình vector có PNG và glow | Ổn | Giữ nguyên |
| Blood Arrow xuyên | Slash và spark | Ổn | Giữ nguyên |
| Blood Arrow nổ | Hoa bỉ ngạn có vòng shock | Ổn | Giữ nguyên |
| Vòng khóa Blood Arrow | Vòng quanh target đã chọn và target còn hợp lệ | Tạo mảng filter mỗi frame | Duyệt trực tiếp với đúng điều kiện chọn hiện có |
| Prompt Blood Arrow | Song ngữ EN/VI | Chữ VI bị lỗi | Khôi phục chữ VI đúng từ HEAD |
| Vignette Blood Arrow | Dòng huyết ở mép trên | Vẫn dịch chuyển khi pause vì update trong draw | Dùng độ chênh clock FX, không tiến khi clock đứng |

Phần ghi “điều phối soát fx.js” trong bảng đã hoàn tất: Rift/Garden dùng sprite bake, RNG riêng, không tạo gradient trong từng khung hình sau warm; bỏ fallback array tạm; mảnh bay vẫn giữ nguồn dùng chung. Rift được dọn khi kết thúc và về menu. Lớp lóe A đã chuyển lên trên thân quái ở lượt chốt.

### Spirit và Phōtokrystos

| Sự kiện | Hiện trạng lúc kiểm kê | Kết quả |
|---|---|---|
| Triệu hồi Spirit | Vòng triệu hồi, hoa tinh thể, burst pool | Giữ dáng, khôi phục tiêu đề gốc, pool có trần |
| Spirit bay và đứng chờ | Core/petal/shard cache, quỹ đạo quanh thân | Giữ hình và bảng màu; không sinh hạt khi clock đứng |
| Spirit bắn | Muzzle glint 65ms | Sửa góc 0; bỏ glint phụ khi giảm chuyển động |
| Đạn linh hồn bay | Crystal bolt cache theo size/tier | Giữ, sửa chọn sprite theo glow/trails |
| Đạn linh hồn trúng | Local burst 85ms, hai mote ở mức cao | RNG riêng, flash giảm trong reduced motion |
| Blade Arc phóng | Launch flare và vòng pool | Giữ, dùng RNG riêng |
| Blade Arc bay | Cung xanh, pixel và atom sprite | Giữ; zero gradient sau khi warm cache |
| Blade Arc trúng | Slash 105ms, tia hai bên | Giữ, giới hạn pool và chất lượng |
| Tích mana | Cung xanh quanh Spirit, mote lúc tăng | Giữ; mote chỉ sinh khi clock tăng |
| Mana đầy 100% | Shard xanh và ready aura | Giữ, không đổi UI nút skill |
| Finale bay ra giữa | Vòng khóa vị trí giữa màn hình | Giữ |
| Finale tụ 2,5s | Mandala thu hẹp, ánh đỏ hồng | Giữ thời gian gameplay |
| Finale laser | Pool bolt 64 slot, đường tâm sáng | Giữ, giảm flash khi reduced motion |
| Finale phóng Spinner | Vòng nổ và shard theo hướng phóng | Giữ; hook Spirit rời đi đã bổ sung |
| Spinner bay | Hai hình vuông quay, halo, trail tối đa 5 điểm | Giữ, tuổi boost không so sai mốc clock |
| Spinner nảy tường | Bounce burst và streak | Dùng timestamp mỹ thuật riêng |
| Spinner chạm mục tiêu | Crunch flash 120ms | RNG riêng, pool hữu hạn |
| Spinner chém chữ thập | Cross flash tại `_arcVfxEnd` | Đọc timestamp mỹ thuật riêng; giảm sáng trong reduced motion |
| Spinner ném Arc Blade mini | Crescent răng cưa cache và slash nhỏ | Giữ, kiểm warm không tạo gradient |
| Spinner hết giờ | Shatter và dust pool | Giữ, reset đầy đủ |
| Spirit biến mất | Thiếu event riêng khi chuyển sang Spinner | Thêm `spirit_depart` và điều phối gắn hook |
| Phōtokrystos biến hình | Hai giai đoạn converge và local flash | Giữ nghi thức, khôi phục Hán tự/Vietnamese; reduced motion giảm lóe |
| Phōtokrystos thường | Thân/cánh/đuôi đã bake, phù văn | Giữ silhouette; sửa nội suy rotation trên pause |
| Ba viên đạn | Muzzle glint và sprite xanh/vàng | Giữ, glint phụ bị bỏ khi reduced motion |
| Boomerang ném | Launch flare xanh/vàng | Giữ, RNG riêng |
| Boomerang bay | PNG gốc, wind-tear cache và halo | Giữ |
| Boomerang nảy | Bounce ring 140ms | Giữ |
| Boomerang quay về | Tether vàng và halo recall | Giữ, không thay tốc độ gameplay |
| DNT khóa 100ms | Tia ngắm, reticle co vào mục tiêu | Giữ thời gian/độ rộng |
| DNT quét 2s | Beam ba lớp, flare đầu/cuối | Giữ; random hạt không sinh trên frozen redraw |
| Mép DNT | Rune ticks và silk-tail | Giữ nét, tái dùng bộ strand cố định |
| Địch tan biến bởi DNT | Light pillar, vòng xanh/vàng, shard | Giữ, RNG riêng |
| Vine mọc trong 1s | Thân gai, sap line, lá đã bake | Đọc `_vineVfxStart`, không dùng timestamp gameplay lệch mốc |
| Vine aura 2s | Aura cache và vòng chậm | Giữ timing, không đổi CC |
| Blessing hồi máu | Dấu cộng xanh tại heal tick | Giữ, reduced motion không bay lên |
| Blessing nhận khiên | Vòng vàng tại shield tick | Giữ, reduced motion không nở bán kính |
| BTM chuẩn bị | Ba vòng tụ và tia sau thân | Giữ |
| BTM kết giới 3,5s | Viền xanh/vàng và wash alpha thấp | Tính góc không cấp phát mảng; giữ vùng giữa đọc được |
| BTM sét 100ms | Jagged bolt pool, tọa độ lệch bake lúc sinh | RNG riêng, pool 64 slot |
| BTM sóng cuối | Vòng xanh/trắng và flare theo chu vi | Giữ, bỏ flare quay và giảm sáng khi reduced motion |
| Phōtokrystos rời đi | Ascension 500ms, scale/fade | Giữ, hạt chỉ sinh khi clock tăng |

Các delegate Vine/BTM/Blessing và hook Spirit rời đi đã nối xong. Finale và BTM dùng rung nhẹ 5/180, giảm chuyển động không gọi rung BTM. Bài kiểm tra thực tế nhánh BTM trả cường độ và thời gian rung bằng 0 khi bật giảm chuyển động.

### Marchosias

| Sự kiện | Hiện trạng lúc kiểm kê | Kết quả |
|---|---|---|
| Xuất hiện | Có vòng rèn co lại và lõi lóe 650ms | Giữ, dùng đồng hồ mô phỏng |
| Lõi thường | Lõi gem, nhịp tụ điện, oscilloscope, điện nhánh | Giữ; giảm chuyển động dùng lõi tĩnh và bỏ dao động nét |
| Thân thường | Giữ lục giác, lớp giáp, mạch xanh và vòng răng | Giữ; vòng răng đứng yên ở giảm chuyển động |
| Bắn thường | Hai lóe miệng bắn 150ms | Giữ; giảm chuyển động hạ độ sáng còn 1/4 |
| Khiên thường | PNG shield-arc, thanh HP và glint dọc cung | Giữ; bỏ closure tạo lại mỗi lần vẽ |
| Khiên trúng | Sóng tại điểm chạm, flash jade ngắn có trần | Giữ |
| Khiên né | Lóe cyan và hai bóng cung lệch pha | Giữ; bỏ bóng động trong giảm chuyển động |
| Khiên bị xuyên | Flash amber và mảnh giáp | Giữ; RNG riêng cho mảnh giáp |
| Last Ward | Vòng nanh/rune vàng PNG và pulse lúc vào trạng thái | Giữ |
| Khiên vỡ | Flash cung, vòng nứt và mảnh giáp bay tiếp tuyến | Giữ |
| Vỡ đủ 5 Sword | Burst vàng mạnh hơn, hai vòng và nhiều mảnh hơn | Giữ |
| Khiên đang hồi | Vòng tiến độ thật, cung hiện dần và tia ráp vào | Giữ |
| Khiên hồi xong | Ring snap và lóe khóa 140ms đầu | Giữ |
| Sóng làm chậm | Vòng mở tới đúng 420px và dấu làm chậm quanh tàu | Giữ; giảm chuyển động hiển thị tại bán kính cuối và mờ dần |
| Bộ đếm Sword | Số xanh cho hàng chờ, số vàng I tới V và chấm trạng thái | Giữ |
| Tụ Sword | Vòng rèn, reveal từ chuôi tới mũi, glint khóa cuối | Giữ bộ PNG gốc và nhịp 750ms |
| Phóng Sword | Launch-burst, lóe miệng phóng và cánh xung kích | Giữ |
| Sword bay | Thân và trăng khuyết ghép sẵn, gió lệch pha, đuôi và tàn lửa | Giữ, không đổi đường tròn 88px |
| Cắt đạn | Cut-spark và lóe amber dưới 100ms | Giữ, dùng pool cắt đạn sẵn có |
| Sword trúng | Móc `_marchVfxSwordHit` cho mỗi mục tiêu bị xuyên, flash và mảnh | Giữ, bổ sung RNG riêng |
| Đất chết | Đất rune mở từ tâm, giữ cảnh báo và vòng 120px | Giữ |
| Mưa kiếm | Bóng, kiếm rơi, kiếm cắm và bụi theo 600/950/1300/1650ms | Giữ; flash cục bộ theo từng nhịp |
| Đất/kiếm tan | Khép đất, chìm kiếm và hạt tro | Giữ |
| Iron Body sau vỡ khiên | Các node vàng theo số lớp, flash khi bị đánh | Giữ; giảm chuyển động không quay node |
| Chết | Flash lõi, hex shockwave, rune đất và mảnh giáp | Giữ |
| Tách minion | Tether từ cha tới minion, flash tại điểm ra | Giữ, pool tối đa 32 tether |
| Minion săn | Chassis tam giác, dấu hiện diện và overdrive theo HP mất | Giữ; giảm chuyển động bỏ strobe và motes quay |
| Minion bám ký sinh | Tether bám, flash và node giáp quanh vật chủ | Giữ; giảm chuyển động không uốn tether hoặc quay node |
| Ward minion | Cung PNG theo hướng tàu, flash khi mất khiên và nứt lúc vỡ | Giữ; RNG riêng cho mảnh vỡ |
| Pressure Clock miễn phí | Pulse amber riêng lúc gọi kiếm miễn phí | Giữ |
| Last Stand 1% | Burst và vòng khi phóng toàn bộ hàng chờ | Giữ; giảm chuyển động hạ flash và giữ bán kính tĩnh |
| Ward chặn DoT | Dò timestamp và flash riêng | Giữ |

## 4. Hiệu năng trước và sau

Baseline lấy từ HEAD `6ba1ab957a82649a341e8b74b81dd79d2fbfc259`, trùng HEAD của repo lúc kiểm tra. Không dùng lại số đo Antigravity làm kết luận cuối.

Chrome headless desktop 1440×900, Canvas 2D, đồ họa cao nhất `_gfxLevel=0`, Pixi tắt, nền tĩnh, giảm chuyển động tắt, tắt audio trong fixture. Seed gameplay cố định. Chạy xen kẽ trước/sau/sau/trước; mỗi lượt 30 khung warm, 180 mẫu update/draw và 90 khoảng rAF được ghi nhận. Số lượng được phục hồi ngoài khoảng đo draw để không giảm tải do đạn cắt cầu hoặc hiệu ứng hết giờ.

Mọi khung draw đo đều có **1 Phōtokrystos, 80 cầu A, 6 rift, 2 Marchosias, 6 Sword và 8 vùng mưa kiếm**. Cả bốn lượt xác nhận đủ 180/180 mẫu với 80 cầu; thêm 27 đạn Spirit ở cuối fixture.

| Chỉ số trung bình | Trước | Sau |
|---|---:|---:|
| Update | 0.184 ms | 0.184 ms |
| Draw | 3.146 ms | 2.240 ms |
| Update + draw | 3.329 ms | 2.425 ms |
| FPS rAF tham khảo | 88.6 | 143.2 |

Draw đổi **-28.79%**, update + draw đổi **-27.17%**. Đạt giới hạn không chậm hơn 10% trên fixture này. FPS rAF chịu ảnh hưởng màn hình và Chrome headless; không suy ra FPS trên điện thoại thật. Thời gian draw là thời gian gọi Canvas trên CPU, không phải phép đo GPU hoàn tất độc lập.

Số thô: [heavy-benchmark-results.json](vfx-swarm-recovery/heavy-benchmark-results.json). Mã tái hiện: [heavy-benchmark.cjs](vfx-swarm-recovery/heavy-benchmark.cjs).

## 5. Ảnh trước và sau

Ảnh ban đầu được giữ nguyên trong `misc/vfx-swarm-shots/`. Ảnh `final-` là chụp lại từ mã chốt, không dùng ảnh cũ để kết luận trạng thái mới. Có **71 ảnh chốt** và một contact sheet. Các cảnh riêng dùng debug đặt thời gian/trạng thái hoặc gọi móc VFX để bắt được từng nhịp ngắn; kiểm thử smoke riêng gọi đường đi skill thật.

| Nhóm | Ảnh ban đầu | Ảnh sau sửa |
|---|---|---|
| A và Rift | [Trước](vfx-swarm-shots/before-skill-a-orbs-rift.png) | [Sau](vfx-swarm-shots/final-after-skill-a-orbs-rift.png) |
| Libra | [Trước](vfx-swarm-shots/before-skill-a-libra.png) | [Sau](vfx-swarm-shots/final-after-skill-a-libra.png) |
| Spirit | [Trước](vfx-swarm-shots/before-skill-s-spirit.png) | [Sau](vfx-swarm-shots/final-after-skill-s-spirit.png) |
| Phōtokrystos | [Trước](vfx-swarm-shots/before-photokrystos-combat.png) | [Sau](vfx-swarm-shots/final-after-photokrystos-combat.png) |
| DNT | [Trước](vfx-swarm-shots/before-photokrystos-dnt.png) | [Sau](vfx-swarm-shots/final-after-photokrystos-dnt.png) |
| BTM | [Trước](vfx-swarm-shots/before-photokrystos-btm.png) | [Sau](vfx-swarm-shots/final-after-photokrystos-btm.png) |
| Marchosias | [Trước](vfx-swarm-shots/before-marchosias-combat.png) | [Sau](vfx-swarm-shots/final-after-marchosias-combat.png) |
| Minion | [Trước](vfx-swarm-shots/before-marchosias-minion.png) | [Sau](vfx-swarm-shots/final-after-marchosias-minion.png) |
| Tải đủ 80 cầu | [HEAD](vfx-swarm-shots/recovery-heavy-before-0.png) | [Sau](vfx-swarm-shots/recovery-heavy-after-1.png) |

[Contact sheet](vfx-swarm-shots/final-contact-sheet.png). [Alpha PNG trên nền đen/trắng/nền game](vfx-swarm-shots/png-transparency-check.png). Năm PNG mới đều RGBA, góc ảnh alpha 0, tổng 134,559 byte, dưới 2 MB.

Danh sách từng ảnh chốt:

- [final-after-skill-a-orbs-rift.png](vfx-swarm-shots/final-after-skill-a-orbs-rift.png)
- [final-after-skill-a-libra.png](vfx-swarm-shots/final-after-skill-a-libra.png)
- [final-after-skill-s-spirit.png](vfx-swarm-shots/final-after-skill-s-spirit.png)
- [final-after-photokrystos-combat.png](vfx-swarm-shots/final-after-photokrystos-combat.png)
- [final-after-photokrystos-dnt.png](vfx-swarm-shots/final-after-photokrystos-dnt.png)
- [final-after-photokrystos-btm.png](vfx-swarm-shots/final-after-photokrystos-btm.png)
- [final-after-marchosias-combat.png](vfx-swarm-shots/final-after-marchosias-combat.png)
- [final-after-marchosias-minion.png](vfx-swarm-shots/final-after-marchosias-minion.png)
- [final-event-skill-a-activate.png](vfx-swarm-shots/final-event-skill-a-activate.png)
- [final-event-skill-a-sacrifice-curse-cut.png](vfx-swarm-shots/final-event-skill-a-sacrifice-curse-cut.png)
- [final-event-skill-a-libra-full.png](vfx-swarm-shots/final-event-skill-a-libra-full.png)
- [final-event-skill-s-finale-spinner.png](vfx-swarm-shots/final-event-skill-s-finale-spinner.png)
- [final-event-photo-dnt-vine-blessing.png](vfx-swarm-shots/final-event-photo-dnt-vine-blessing.png)
- [final-event-march-shield-ironbody.png](vfx-swarm-shots/final-event-march-shield-ironbody.png)
- [final-event-a-hit-true-shards.png](vfx-swarm-shots/final-event-a-hit-true-shards.png)
- [final-event-a-shard-hit.png](vfx-swarm-shots/final-event-a-shard-hit.png)
- [final-event-a-lock-chase.png](vfx-swarm-shots/final-event-a-lock-chase.png)
- [final-event-a-rift-open.png](vfx-swarm-shots/final-event-a-rift-open.png)
- [final-event-a-rift-slow-dot-chain.png](vfx-swarm-shots/final-event-a-rift-slow-dot-chain.png)
- [final-event-a-rift-swallow.png](vfx-swarm-shots/final-event-a-rift-swallow.png)
- [final-event-a-rift-close.png](vfx-swarm-shots/final-event-a-rift-close.png)
- [final-event-a-libra-pierce.png](vfx-swarm-shots/final-event-a-libra-pierce.png)
- [final-event-a-blood-stack.png](vfx-swarm-shots/final-event-a-blood-stack.png)
- [final-event-a-blood-windup.png](vfx-swarm-shots/final-event-a-blood-windup.png)
- [final-event-a-blood-flight.png](vfx-swarm-shots/final-event-a-blood-flight.png)
- [final-event-a-blood-explosion.png](vfx-swarm-shots/final-event-a-blood-explosion.png)
- [final-event-s-summon.png](vfx-swarm-shots/final-event-s-summon.png)
- [final-event-s-mana-ready.png](vfx-swarm-shots/final-event-s-mana-ready.png)
- [final-event-s-bullets.png](vfx-swarm-shots/final-event-s-bullets.png)
- [final-event-s-arc.png](vfx-swarm-shots/final-event-s-arc.png)
- [final-event-s-finale-moving.png](vfx-swarm-shots/final-event-s-finale-moving.png)
- [final-event-s-finale-charging.png](vfx-swarm-shots/final-event-s-finale-charging.png)
- [final-event-s-spinner-launch.png](vfx-swarm-shots/final-event-s-spinner-launch.png)
- [final-event-s-spinner-cross-mini.png](vfx-swarm-shots/final-event-s-spinner-cross-mini.png)
- [final-event-s-spinner-bounce.png](vfx-swarm-shots/final-event-s-spinner-bounce.png)
- [final-event-s-spinner-expire.png](vfx-swarm-shots/final-event-s-spinner-expire.png)
- [final-event-photo-transform-converge.png](vfx-swarm-shots/final-event-photo-transform-converge.png)
- [final-event-photo-transform-flash.png](vfx-swarm-shots/final-event-photo-transform-flash.png)
- [final-event-photo-volley.png](vfx-swarm-shots/final-event-photo-volley.png)
- [final-event-photo-brang-throw.png](vfx-swarm-shots/final-event-photo-brang-throw.png)
- [final-event-photo-brang-return.png](vfx-swarm-shots/final-event-photo-brang-return.png)
- [final-event-photo-dnt-lock.png](vfx-swarm-shots/final-event-photo-dnt-lock.png)
- [final-event-photo-dnt-beam.png](vfx-swarm-shots/final-event-photo-dnt-beam.png)
- [final-event-photo-vine-growth.png](vfx-swarm-shots/final-event-photo-vine-growth.png)
- [final-event-photo-vine-aura.png](vfx-swarm-shots/final-event-photo-vine-aura.png)
- [final-event-photo-blessing.png](vfx-swarm-shots/final-event-photo-blessing.png)
- [final-event-photo-btm-warming.png](vfx-swarm-shots/final-event-photo-btm-warming.png)
- [final-event-photo-btm-field.png](vfx-swarm-shots/final-event-photo-btm-field.png)
- [final-event-photo-btm-shockwave.png](vfx-swarm-shots/final-event-photo-btm-shockwave.png)
- [final-event-photo-depart.png](vfx-swarm-shots/final-event-photo-depart.png)
- [final-event-march-spawn.png](vfx-swarm-shots/final-event-march-spawn.png)
- [final-event-march-shot.png](vfx-swarm-shots/final-event-march-shot.png)
- [final-event-march-shield-hit.png](vfx-swarm-shots/final-event-march-shield-hit.png)
- [final-event-march-shield-evade.png](vfx-swarm-shots/final-event-march-shield-evade.png)
- [final-event-march-shield-pierce.png](vfx-swarm-shots/final-event-march-shield-pierce.png)
- [final-event-march-last-ward.png](vfx-swarm-shots/final-event-march-last-ward.png)
- [final-event-march-shield-break.png](vfx-swarm-shots/final-event-march-shield-break.png)
- [final-event-march-shield-fullcycle.png](vfx-swarm-shots/final-event-march-shield-fullcycle.png)
- [final-event-march-shield-recover.png](vfx-swarm-shots/final-event-march-shield-recover.png)
- [final-event-march-shield-recovered.png](vfx-swarm-shots/final-event-march-shield-recovered.png)
- [final-event-march-shockwave.png](vfx-swarm-shots/final-event-march-shockwave.png)
- [final-event-march-counter-forge.png](vfx-swarm-shots/final-event-march-counter-forge.png)
- [final-event-march-sword-hit-cut.png](vfx-swarm-shots/final-event-march-sword-hit-cut.png)
- [final-event-march-rain-open.png](vfx-swarm-shots/final-event-march-rain-open.png)
- [final-event-march-rain-impact.png](vfx-swarm-shots/final-event-march-rain-impact.png)
- [final-event-march-rain-fade.png](vfx-swarm-shots/final-event-march-rain-fade.png)
- [final-event-march-ironbody.png](vfx-swarm-shots/final-event-march-ironbody.png)
- [final-event-march-death.png](vfx-swarm-shots/final-event-march-death.png)
- [final-event-march-minion-hunt.png](vfx-swarm-shots/final-event-march-minion-hunt.png)
- [final-event-march-parasite.png](vfx-swarm-shots/final-event-march-parasite.png)
- [final-event-march-last-stand.png](vfx-swarm-shots/final-event-march-last-stand.png)

## 6. File giao cho người commit

Chỉ các file dưới đây thuộc bộ thay đổi runtime VFX đang chờ commit. Những file/thư mục không liên quan có sẵn trong `git status` không thuộc công việc này.

File đã sửa:

- `guide.html`
- `index.html`
- `js/entities/marchosias.js`
- `js/main.js`
- `js/offline.js`
- `js/render/core.js`
- `js/render/enemy-marchosias.js`
- `js/render/fx.js`
- `js/render/player.js`
- `js/render/skill-a.js`
- `js/render/skill-s-spirit.js`
- `js/skills/misc-mechanics.js`
- `js/skills/skill-a.js`
- `js/skills/skill-s-spirit.js`
- `sw.js`

Ảnh mới:

- `assets/images/game/enemies/marchosias/last-ward-ring.png`
- `assets/images/game/enemies/marchosias/minion-drone.png`
- `assets/images/game/enemies/marchosias/minion-ward.png`
- `assets/images/game/enemies/marchosias/shield-arc.png`
- `assets/images/game/enemies/marchosias/shield-shard.png`

`index.html` dùng version `20261129-vfx2` cho các script đã sửa. Service worker tăng đúng một lần từ v754 lên v755. Cả `sw.js` và `js/offline.js` có đủ 5 ảnh mới. Dòng FEAT nằm trong entry CURRENT, trước nhóm FIX.

Báo cáo/QA ở `misc/` không tải vào game. Danh sách file QA cấp trên cùng hiện có, để người sau biết nguồn số đo và bản sửa:

- `misc/vfx-swarm-recovery/browser-smoke-results.json`
- `misc/vfx-swarm-recovery/browser-smoke.cjs`
- `misc/vfx-swarm-recovery/build-final-visual.py`
- `misc/vfx-swarm-recovery/build-head-baseline.cjs`
- `misc/vfx-swarm-recovery/check-skill-a.cjs`
- `misc/vfx-swarm-recovery/check-skill-s.cjs`
- `misc/vfx-swarm-recovery/coordinator-edit.py`
- `misc/vfx-swarm-recovery/final-visual-results.json`
- `misc/vfx-swarm-recovery/final-visual.cjs`
- `misc/vfx-swarm-recovery/finish-skill-s.py`
- `misc/vfx-swarm-recovery/fix-garden.py`
- `misc/vfx-swarm-recovery/fix-rift.py`
- `misc/vfx-swarm-recovery/fix-skill-a.py`
- `misc/vfx-swarm-recovery/fix-skill-s.py`
- `misc/vfx-swarm-recovery/head-baseline-revision.txt`
- `misc/vfx-swarm-recovery/heavy-benchmark-results.json`
- `misc/vfx-swarm-recovery/heavy-benchmark.cjs`
- `misc/vfx-swarm-recovery/make-contact-sheet.py`
- `misc/vfx-swarm-recovery/march-review.md`
- `misc/vfx-swarm-recovery/march-targeted-qa.cjs`
- `misc/vfx-swarm-recovery/skill-a-review.md`
- `misc/vfx-swarm-recovery/skill-s-review.md`
- `misc/vfx-swarm-recovery/static-audit.cjs`
- `misc/vfx-swarm-recovery/static-audit.json`
- `misc/vfx-swarm-recovery/style.md`
- `misc/vfx-swarm-recovery/test-runtime.cjs`
- `misc/vfx-swarm-recovery/write-final-report.py`

- `misc/vfx-swarm-report.md`
- `misc/vfx-swarm-shots/final-contact-sheet.png`
- Toàn bộ ảnh chốt đã liệt kê ở mục 5.

Thư mục `before/` là bản sao lúc tiếp quản và `head-baseline/` là fixture HEAD có sẵn phục vụ đối chiếu, không đưa vào bản phát hành. Không chạy lại hai script phase cũ vì chúng chứa đường dẫn ngoài repo; bộ QA chốt chỉ ghi trong `misc/`.

## 7. Kiểm tra đã chạy

- `static-audit.cjs`: 117 script cổ điển ghép chung không xung đột tên/syntax; CRLF đúng; version script đã đổi; cache tăng đúng một; mọi đường dẫn precache tồn tại; PNG trong cả hai danh sách; không có failure.
- `check-skill-a.cjs`: pool có trần, orb không tạo gradient sau warm, RNG riêng, target ring không filter cấp phát mỗi khung, Blood Arrow dừng/tiếp tục đúng và reset sạch.
- `check-skill-s.cjs`: vẽ lại tại cùng clock không đổi góc/hạt/con trỏ pool; Photo/Arc/mini Arc không tạo gradient sau warm; reset pool và reduced motion qua.
- `march-targeted-qa.cjs`: không dùng RNG gameplay; 10 tổ hợp đồ họa/reduced; trần 48 flash, 64 shard, 32 tether, 12 shockwave; hết hạn và reset về 0; fallback khi ảnh chưa sẵn sàng chạy được.
- `browser-smoke.cjs`: 9/9 kiểm tra qua. Gọi thật A khóa/trúng/16 mảnh/rift; S bắn/trúng; biến hình DNT 100ms và Vine; Finale 2500ms; Sword 750ms và swept hit/mưa kiếm; pool cap; restart/menu; gameLoop pause/cutscene.
- Đủ 5 mức đồ họa và reduced motion; viewport 390×844 không có lỗi JavaScript. Đây là mô phỏng viewport, không phải điện thoại vật lý.
- `final-visual.cjs`: 71 ảnh trạng thái, không lỗi JavaScript và không response 404/HTTP lỗi cho file game; BTM reduced motion trả shake 0/0.
- Benchmark ghép cặp đúng đủ tải và đạt giới hạn 10%.
- `git diff --check`: qua. Không thêm dấu gạch dài hoặc ký tự Unicode thay thế trong các dòng thay đổi.

Kết quả JSON chi tiết nằm cạnh từng script kiểm tra.

## 8. Giới hạn kiểm chứng

- `dev-server.cmd 5699` khởi động thành công. Chrome trong môi trường này bị `ERR_NETWORK_ACCESS_DENIED` khi truy cập socket localhost trực tiếp. QA tiếp tục bằng Playwright cấp file nguyên gốc từ repo qua route localhost, vẫn chạy index và các script thật trong Chrome, không mock renderer/Canvas. Chưa xác nhận đường truyền HTTP trực tiếp hoặc cài service worker trên máy người chơi.
- Google Fonts và Google Analytics bị DNS `ERR_NAME_NOT_RESOLVED`. Có request audio bị `ERR_ABORTED` khi fixture reset phiên; không có HTTP 404 cho asset game. Audio bị tắt có chủ đích trong QA, không dùng bộ này để xác nhận âm thanh.
- Không đo điện thoại thật hoặc chơi tay nhiều giờ. Số hiệu năng là fixture headless đã ghi cấu hình, không cam kết FPS cho mọi thiết bị.
- Ảnh trước ban đầu là tài liệu bàn giao; chỉ cặp heavy HEAD/final có kiểm soát seed, số lượng và quy trình đo đồng nhất. Các ảnh hiệu ứng ngắn là chụp trạng thái debug; đường đi gameplay tiêu biểu đã được kiểm riêng bằng smoke.

Không có lỗi runtime hoặc thiếu asset game còn tồn tại trong các bài kiểm tra chốt. Những giới hạn trên được giữ rõ, không ghi là đã kiểm đầy đủ trên thiết bị thật.
