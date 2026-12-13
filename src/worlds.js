// World themes (6 x 50 levels)
export const WORLDS = [
  { id: 'tr', key: 'w_tr', ground: 'g_tr', st: 'tr', train: 't_tr', tunnel: 'rock', lm: 'lm_tr', stamp: 'stamp0',
    decor: { trees: [11, 12, 13, 14, 15, 16, 4, 5, 6, 7], houses: [0, 1, 2, 3, 17, 18, 19, 20, 21, 22], misc: [8, 9, 10] },
    names: ['Haydarpaşa', 'Sirkeci', 'Alsancak', 'Ankara', 'Eskişehir', 'Konya'], tint: null },
  { id: 'it', key: 'w_it', ground: 'g_it', st: 'it', train: 't_it', tunnel: 'rock2', lm: 'lm_it', stamp: 'stamp1',
    decor: { trees: [0, 1, 2, 3, 7, 8], houses: [4, 5, 6], misc: [9, 10, 11] },
    names: ['Firenze', 'Pisa', 'Siena', 'Verona', 'Bologna', 'Roma'], tint: null },
  { id: 'jp', key: 'w_jp', ground: 'g_jp', st: 'jp', train: 't_jp', tunnel: 'autumn', lm: 'lm_jp', stamp: 'stamp2',
    decor: { trees: [0, 1, 2, 3, 4, 11, 12, 13, 14, 15, 16], houses: [5, 6, 7, 17, 18, 19], misc: [8, 9, 10, 20] },
    names: ['Kyoto', 'Nara', 'Shibuya', 'Nikko', 'Hakone', 'Osaka'], tint: null },
  { id: 'ch', key: 'w_ch', ground: 'g_ch', st: 'ch', train: 't_ch', tunnel: 'snow', lm: 'lm_ch', stamp: 'stamp3',
    decor: { trees: [3, 4, 5, 6, 12, 13, 15, 17, 18, 20], houses: [0, 1, 2, 14, 16, 19, 22], misc: [10, 11, 21] },
    names: ['Zermatt', 'Interlaken', 'Grindelwald', 'St. Moritz', 'Brig', 'Luzern'], tint: null },
  { id: 'metro', key: 'w_metro', ground: 'g_metro', st: 'metro', train: 't_metro', tunnel: 'concrete', lm: 'lm_metro', stamp: 'stamp4',
    decor: { trees: [7, 13], houses: [0, 1, 2, 3, 9, 10, 11, 12], misc: [4, 5, 6, 8, 14, 15] },
    names: ['Grand Central', 'Penn', "King's Cross", 'Paddington', 'Waterloo', 'Euston'], tint: null },
  { id: 'night', key: 'w_night', ground: 'g_night', st: 'night', train: 't_night', tunnel: 'rock', lm: 'lm_night', stamp: 'stamp5',
    decor: { trees: [4, 5], houses: [0, 1, 2, 3], misc: [6, 7, 8, 10] },
    names: ['Paris', 'Venedik', 'Viyana', 'Budapeşte', 'Sirkeci', 'Münih'], tint: 'night' },
];
export const COLOR_INDEX = { red: 0, blue: 1, green: 2, yellow: 3, purple: 4, orange: 5 };

// Train skins (collection)
export const SKINS = [
  { id: 'theme', key: 'skin_theme', price: 0 },
  { id: 'classic', key: 'skin_classic', price: 3000 },
  { id: 'service', key: 'skin_service', price: 3000, sprite: 't_service' },
  { id: 'freight', key: 'skin_freight', price: 5000, sprite: 't_freight' },
  { id: 'steam', key: 'skin_steam', price: 8000, sprite: 't_steam' },
  { id: 'bullet', key: 'skin_bullet', price: 20000, sprite: 't_bullet' },
  { id: 'redexp', key: 'skin_redexp', price: -1, sprite: 't_tr', how: 'how_starter' },
  { id: 'nightexp', key: 'skin_nightexp', price: -1, sprite: 't_night', how: 'how_pass' },
  { id: 'goldexp', key: 'skin_goldexp', price: -1, sprite: 't_gold', how: 'how_passport' },
];

// "Did you know?" facts per world
export const FACTS = {
  tr: [
    ['Haydarpaşa Garı 1908\'de hizmete açıldı.', 'Istanbul\'s Haydarpaşa Station opened in 1908.'],
    ['Sirkeci Garı, ünlü Orient Express\'in son durağıydı.', 'Sirkeci Station was the final stop of the famous Orient Express.'],
    ['Ankara Garı\'nın bugünkü binası 1937\'de açıldı.', 'Ankara Station\'s current building opened in 1937.'],
    ['Türkiye\'nin ilk hızlı treni 2009\'da Ankara–Eskişehir hattında sefere başladı.', 'Türkiye\'s first high-speed train started running between Ankara and Eskişehir in 2009.'],
    ['Marmaray, Asya ile Avrupa\'yı denizin altından bağlayan bir demiryolu tünelidir.', 'Marmaray is a rail tunnel that links Asia and Europe under the sea.'],
    ['Türkiye\'nin ilk demiryolu İzmir–Aydın hattıdır; yapımına 1856\'da başlandı.', 'Türkiye\'s first railway was the İzmir–Aydın line; construction began in 1856.'],
  ],
  it: [
    ['Firenze Santa Maria Novella Garı 1934\'te açıldı.', 'Florence Santa Maria Novella station opened in 1934.'],
    ['Pisa Kulesi, yumuşak zemin yüzünden eğiktir.', 'The Leaning Tower of Pisa leans because of its soft ground.'],
    ['İtalya\'nın hızlı trenleri saatte 300 km hıza ulaşabilir.', 'Italy\'s high-speed trains can reach 300 km/h.'],
    ['Venedik\'e tren, 1846\'da açılan uzun bir köprüyle denizin üstünden ulaşır.', 'Trains reach Venice over the sea on a long bridge opened in 1846.'],
    ['Milano Centrale, Avrupa\'nın en büyük garlarından biridir.', 'Milano Centrale is one of the largest stations in Europe.'],
  ],
  jp: [
    ['Japonya\'nın hızlı treni Shinkansen 1964\'te Tokyo–Osaka arasında açıldı.', 'Japan\'s Shinkansen opened between Tokyo and Osaka in 1964.'],
    ['Japon hızlı trenlerinin ortalama gecikmesi 1 dakikanın altındadır.', 'The average delay of Japanese bullet trains is under one minute.'],
    ['Tokyo\'daki Shinjuku, dünyanın en kalabalık tren istasyonudur.', 'Tokyo\'s Shinjuku is the world\'s busiest train station.'],
    ['Kyoto İstasyonu\'nun bugünkü binası 1997\'de açıldı.', 'Kyoto Station\'s current building opened in 1997.'],
    ['Japonya\'da birçok istasyonda tren kalkmadan önce kısa melodiler çalar.', 'Many Japanese stations play short jingles before a train departs.'],
  ],
  ch: [
    ['İsviçre\'deki Gotthard Ana Tüneli 57 km ile dünyanın en uzun demiryolu tünelidir.', 'Switzerland\'s 57 km Gotthard Base Tunnel is the world\'s longest railway tunnel.'],
    ['Zermatt\'ta benzinli araçlar yasaktır; köye trenle gidilir.', 'Petrol cars are banned in Zermatt; you get there by train.'],
    ['Glacier Express, "dünyanın en yavaş ekspresi" olarak bilinir.', 'The Glacier Express is known as "the slowest express train in the world".'],
    ['Jungfraujoch, 3.454 m ile Avrupa\'nın en yüksek tren istasyonudur.', 'At 3,454 m, Jungfraujoch is Europe\'s highest railway station.'],
    ['İsviçre trenleri dakikliğiyle dünyaca ünlüdür.', 'Swiss trains are famous worldwide for being on time.'],
  ],
  metro: [
    ['Londra Metrosu 1863\'te açılan dünyanın ilk metrosudur.', 'The London Underground, opened in 1863, is the world\'s first metro.'],
    ['New York\'taki Grand Central, peron sayısıyla dünyanın en büyük garıdır.', 'New York\'s Grand Central has more platforms than any other station in the world.'],
    ['Londra\'daki Paddington Garı 1854\'te açıldı.', 'London\'s Paddington Station opened in 1854.'],
    ['New York metrosu günün her saati çalışır.', 'The New York subway runs 24 hours a day.'],
    ['Londra\'da metroya "The Tube" denir.', 'Londoners call their metro "the Tube".'],
  ],
  night: [
    ['Orient Express ilk seferine 1883\'te Paris\'ten çıktı.', 'The Orient Express made its first journey from Paris in 1883.'],
    ['Orient Express\'in son durağı İstanbul Sirkeci\'ydi.', 'The Orient Express ended its journey at Istanbul Sirkeci.'],
    ['Agatha Christie\'nin ünlü bir polisiye romanı Orient Express\'te geçer.', 'One of Agatha Christie\'s famous mysteries is set on the Orient Express.'],
    ['Budapeşte Keleti Garı 1884\'te açıldı.', 'Budapest Keleti Station opened in 1884.'],
    ['Gece trenlerinde yolcular yataklı vagonlarda uyuyarak yolculuk eder.', 'On night trains, passengers sleep in sleeper cars while they travel.'],
  ],
};
