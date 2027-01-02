// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Aquarius sigil data (EN + VI), loaded after js/sigils/core.js.

SIGIL_DEFS.aquarius = {
        name: 'Aquarius', element: 'Air', color: '#378ADD',
        buffs: [
            { id: 'luong_nghi_loi_an', name: 'Twin Pole Verdict', type: 'SPEC', typeC: '#f59e0b',
              desc: 'Fly left or right to switch your shot pole. After 2.5s without changing direction, it flips every 8 shots. Opposite poles break and stack ATK. Skill G charges 35% faster and hits 40% harder.' },
            { id: 'thien_ha_quan_dinh', name: 'Celestial Libation', type: 'ATK', typeC: '#ef4444',
              desc: 'Kills fill the Astral Amphora. It rises on its own, swallows enemy bullets, strikes with lightning, then bursts into a constellation.' },
        ]
};

SIGIL_I18N_VI.aquarius = { name: 'Bảo Bình', element: 'Phong', buffs: {
        luong_nghi_loi_an: { name: 'Lưỡng Nghi Lôi Ấn', desc: 'Bay trái hoặc phải để đổi cực đạn. Không đổi hướng trong 2,5s thì tự đảo cực mỗi 8 phát. Hai cực chạm nhau gây Phá Cực và cộng dồn ATK. Skill G nạp nhanh hơn 35%, mạnh hơn 40%.' },
        thien_ha_quan_dinh: { name: 'Thiên Hà Quán Đỉnh', desc: 'Hạ gục nạp đầy Tinh Hà Bảo Bình. Bình tự bay lên, nuốt đạn địch, đánh sét liên tục rồi vỡ thành chòm sao.' },
}};
