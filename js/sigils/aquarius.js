// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Aquarius sigil data (EN + VI), loaded after js/sigils/core.js.

SIGIL_DEFS.aquarius = {
        name: 'Aquarius', element: 'Air', color: '#378ADD',
        buffs: [
            { id: 'luong_nghi_loi_an', name: 'Twin Pole Verdict', type: 'SPEC', typeC: '#f59e0b',
              desc: 'Flying left or right charges your shots with opposite poles. Opposite poles meeting set off a Polarity Break that grants stacking ATK. Skill G charges 35% faster, deals 40% more damage and becomes the Astral Storm Matrix.' },
            { id: 'thien_ha_quan_dinh', name: 'Celestial Libation', type: 'ATK', typeC: '#ef4444',
              desc: 'Kills, overkill and Polarity Breaks fill the Astral Amphora. When full it rises on its own, slows what surrounds it, lashes and pours lightning, then shatters into the Aquarius constellation. It resonates with Tesla Coils.' },
        ]
};

SIGIL_I18N_VI.aquarius = { name: 'Bảo Bình', element: 'Phong', buffs: {
        luong_nghi_loi_an: { name: 'Lưỡng Nghi Lôi Ấn', desc: 'Bay trái hoặc phải nạp cho đạn hai cực trái nhau. Hai cực gặp nhau gây Phá Cực và cộng dồn ATK. Skill G nạp nhanh hơn 35%, sát thương tăng 40% và hóa thành Tinh Đồ Lôi Trận.' },
        thien_ha_quan_dinh: { name: 'Thiên Hà Quán Đỉnh', desc: 'Hạ gục, sát thương dư và Phá Cực nạp đầy Tinh Hà Bảo Bình. Khi đầy, bình tự bay lên, làm chậm mọi thứ quanh nó, quất và trút sét, rồi vỡ thành chòm sao Bảo Bình. Bình cộng hưởng với Cuộn Tesla.' },
}};
