// Pisces: Space Journey. Copyright (c) 2024 An Nguyen. Licensed under the PolyForm Noncommercial License 1.0.0.
// Taurus sigil data (EN + VI). Split out of the old monolithic
// js/sigils.js; loaded after js/sigils/core.js, which declares SIGIL_DEFS and
// SIGIL_I18N_VI as empty objects for every sigil file to assign its own entry into.

SIGIL_DEFS.taurus = {
        name: 'Taurus', element: 'Earth', color: '#4D9B2A',
        buffs: [
            { id: 'doi_hinh_chien', name: 'Yuusha Party', type: 'SPEC', typeC: '#f59e0b',
              desc: 'Summons a squad of 4: Tank, Support, Marksman and Mage. They take bullets and piercing hits meant for you, but every third redirected piercing hit also reaches the ship. Fallen members return after 7s.' },
            { id: 'hiep_luc', name: 'Squad Synergy', type: 'ATK', typeC: '#ef4444',
              desc: 'Every 4.5s the squad Chain Strikes the densest pack: Gravity Seal, split arrow, slash and heal. Hits fill a meter that becomes Taurus Charge.' },
        ]
};

SIGIL_I18N_VI.taurus = { name: 'Kim Ngưu', element: 'Thổ', buffs: {
        doi_hinh_chien: { name: 'Tổ Đội Dũng Giả', desc: 'Triệu hồi tổ đội 4 người: Tank, Support, Marksman và Mage. Cả đội đỡ đạn và đòn xuyên nhắm vào bạn, mỗi đòn xuyên thứ ba cũng lọt tới tàu; gục thì 7s sau quay lại.' },
        hiep_luc: { name: 'Hiệp Lực Tổ Đội', desc: 'Mỗi 4,5s cả đội Liên Kích cụm địch đông nhất: Trọng Lực Trận, đại tiễn tách mũi, đại trảm và hồi máu. Đòn trúng nạp thanh để hóa Kim Ngưu Xung Phong.' },
}};
