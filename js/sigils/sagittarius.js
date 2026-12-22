// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Sagittarius sigil data (EN + VI). Split out of the old monolithic
// js/sigils.js; loaded after js/sigils/core.js, which declares SIGIL_DEFS and
// SIGIL_I18N_VI as empty objects for every sigil file to assign its own entry into.

SIGIL_DEFS.sagittarius = {
        name: 'Sagittarius', element: 'Fire', color: '#EF9F27',
        buffs: [
            { id: 'song_luoi', name: 'Twin Blades', type: 'ATK', typeC: '#ef4444',
              desc: 'Blades and boomerangs come in pairs and slow what they cut by 30%. Auto fire throws an arc blade every 7th volley. Skill F throws 2 boomerangs. Also empowers the Spinner.' },
            { id: 'tam_sao', name: 'Eight Stars', type: 'SPEC', typeC: '#60a5fa',
              desc: 'Cuts light stars. At 8, press S to fuse with the Spirit: invincible, the world slows, shots turn into crescents and a star barrage breaks every damage cap. A, D and F each gain one union art. Phōtokrystos or a full Primeval meter raises it to Genesis.' },
        ]
};

SIGIL_I18N_VI.sagittarius = { name: 'Nhân Mã', element: 'Hỏa', buffs: {
        song_luoi: { name: 'Song Lưỡi', desc: 'Lưỡi kiếm và boomerang đi thành cặp, làm chậm 30% kẻ bị chém. Đạn tự động phóng kiếm cung mỗi loạt thứ 7. Skill F ném 2 boomerang. Cũng tăng sức cho Spinner.' },
        tam_sao: { name: 'Tám Sao', desc: 'Mỗi nhát chém thắp sao. Đủ 8 sao, bấm S để Hợp Thể với Tinh Linh: bất tử, thế giới chậm lại, đạn thành vòng cung và mưa tên sao phá mọi giới hạn sát thương. A, D và F mỗi nút có một chiêu Hợp Thể. Phōtokrystos hoặc thanh Khởi Nguyên đầy sẽ nâng lên bậc Khởi Nguyên.' },
}};
