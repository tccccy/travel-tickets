/* 離線緊急資訊。每個號碼都從列出的官方網頁查到，沒有查到的國家不放 */
export const CHECKED = '2026-12-28';
const boca = (n, k) => `https://www.boca.gov.tw/sp-foof-countrycp-02-${n}-${k}-1.html`;
const EU = [['警察、救護車、消防', '112']], EUSRC = 'https://europa.eu/youreurope/citizens/travel/security-and-emergencies/emergency/';
// local：當地緊急電話；office：台灣駐外館處 [名稱, 急難電話, 辦公時間電話, 轄區]
export const SOS = {
  泰國: { local: [['警察', '191'], ['救護車', '1669'], ['觀光警察，會說英文', '1155']], office: [['駐泰國台北經濟文化辦事處', '+66816664006', '+6621193555']], src: ['https://thailand.go.th/issue-focus-detail/essential-tourist-assistance-contact-numbers-to-ensure-a-smooth-and-safe-journey', boca(24, 'dec45')] },
  日本: { local: [['警察', '110'], ['救護車、消防', '119'], ['旅客熱線，有中文', '05038162787']], office: [['台北駐日經濟文化代表處', '+818010097179', '+81332807811']], src: ['https://www.japan.travel/en/plan/hotline/', boca(29, '77969')] },
  澳洲: { local: [['警察、救護車、消防', '000']], office: [['駐墨爾本台北經濟文化辦事處', '+61413880934', '+61396508611', '維多利亞州、南澳州、塔斯馬尼亞州']], src: ['https://www.triplezero.gov.au/', 'https://www.taiwanembassy.org/aumel/post/12.html'] },
  捷克: { local: [...EU, ['救護車', '155'], ['警察', '158']], office: [['駐捷克台北經濟文化辦事處', '+420603166707', '+420233320606']], src: [boca(55, '97d44')] },
  德國: { local: EU, office: [['駐德國台北代表處', '+491713898257', '+4930203610', '柏林、薩克森等東部各邦'], ['慕尼黑辦事處', '+491746326739', '+49895126790', '巴伐利亞、巴登-符騰堡'], ['法蘭克福辦事處', '+491713147552', '+4969745734', '黑森、北萊茵等西部各邦'], ['漢堡辦事處', '+491715217081', '+4940447788', '漢堡、下薩克森等北部各邦']], src: [EUSRC, 'https://www.roc-taiwan.org/demuc/post/4374.html'] },
  奧地利: { local: EU, office: [['駐奧地利台北經濟文化代表處', '+436643450455', '+4312124720']], src: [EUSRC, boca(54, 'b0087')] },
  斯洛伐克: { local: EU, office: [['駐斯洛伐克台北代表處', '+421915108489', '+421258253220']], src: [EUSRC, boca(78, '98b69')] },
  匈牙利: { local: EU, office: [['駐匈牙利代表處', '+36309641546', '+3612662884']], src: [EUSRC, boca(77, '2fc2d')] },
  西班牙: { local: EU, office: [['駐西班牙台北經濟文化辦事處', '+34639384883', '+34915718426']], src: [EUSRC, 'https://www.taiwanembassy.org/es/post/51.html'] },
  義大利: { local: EU, office: [['駐義大利台北代表處', '+393668066434', ''], ['駐米蘭台北辦事處', '+393342222171', '+390245496612']], src: [EUSRC, boca(53, 'ca74a'), boca(288, '17a02')] }
};
// 其他歐盟國家：112 通用，館處電話還沒查證
export const EU_ONLY = ['法國', '葡萄牙', '荷蘭', '比利時', '波蘭', '愛爾蘭', '克羅埃西亞', '斯洛維尼亞', '盧森堡', '丹麥', '瑞典', '芬蘭', '希臘'];
export const EU_LOCAL = { local: EU, office: [], src: [EUSRC] };
export const MOFA = { free: '+886800085095', src: 'https://www.boca.gov.tw/cp-87-2121-7a5da-1.html' };
