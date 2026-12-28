import { addNames, L } from './i18n.js';
/* 城市對照：從名稱、地址、機場代碼認出城市、國家與時區。認不出來就留給使用者填 */
const RAW = `
台灣|Asia/Taipei|台北:臺北,taipei,桃園,taoyuan,tpe,tsa,松山機場;高雄:kaohsiung,khh;台中:臺中,taichung,rmq;台南:臺南,tainan;花蓮:hualien
泰國|Asia/Bangkok|曼谷:bangkok,กรุงเทพ,สุวรรณภูมิ,素萬那普,廊曼,suvarnabhumi,don mueang,bkk,dmk;華欣:hua hin,huahin,หัวหิน,hhq;清邁:chiang mai,เชียงใหม่,cnx;普吉:phuket,ภูเก็ต,hkt;芭達雅:pattaya,พัทยา;清萊:chiang rai,เชียงราย,cei;喀比:krabi,กระบี่,kbv;蘇梅島:koh samui,เกาะสมุย,usm;大城:ayutthaya,อยุธยา
日本|Asia/Tokyo|東京:tokyo,成田,羽田,narita,haneda,nrt,hnd;大阪:osaka,関西空港,關西機場,kix,itm;京都:kyoto;奈良:nara;神戶:神戸,kobe,ukb;名古屋:nagoya,ngo;福岡:fukuoka,fuk;札幌:sapporo,新千歲,新千歳,cts;沖繩:沖縄,okinawa,那霸,那覇,naha,oka;廣島:広島,hiroshima,hij;金澤:金沢,kanazawa;仙台:sendai,sdj;鎌倉:kamakura;箱根:hakone;熊本:kumamoto,kmj;鹿兒島:鹿児島,kagoshima,koj;函館:hakodate,hkd;高松:takamatsu,tak;富士河口湖:河口湖,kawaguchiko
韓國|Asia/Seoul|首爾:seoul,서울,仁川,incheon,icn,金浦,gimpo,gmp;釜山:busan,부산,pus;濟州:jeju,제주,cju;大邱:daegu,대구,tae
香港|Asia/Hong_Kong|香港:hong kong,hongkong,hkg
澳門|Asia/Macau|澳門:macau,macao,mfm
中國|Asia/Shanghai|上海:shanghai,pvg,sha;北京:beijing,pek,pkx;廣州:广州,guangzhou,can airport;深圳:shenzhen,szx;成都:chengdu,ctu,tfu;杭州:hangzhou,hgh;廈門:厦门,xiamen,xmn
新加坡|Asia/Singapore|新加坡:singapore,sin airport,changi,樟宜
馬來西亞|Asia/Kuala_Lumpur|吉隆坡:kuala lumpur,kul;檳城:penang,pen airport;亞庇:沙巴,kota kinabalu,bki;蘭卡威:langkawi,lgk
越南|Asia/Ho_Chi_Minh|胡志明市:ho chi minh,saigon,sgn,hồ chí minh;河內:hanoi,hà nội,han airport;峴港:da nang,danang,đà nẵng,dad;會安:hoi an,hội an;芽莊:nha trang,cxr;富國島:phu quoc,phú quốc,pqc
菲律賓|Asia/Manila|馬尼拉:manila,mnl;宿霧:cebu,ceb;長灘島:boracay,mph;巴拉望:palawan,puerto princesa,el nido
印尼|Asia/Makassar|峇里島:bali,denpasar,烏布,ubud,dps
印尼|Asia/Jakarta|雅加達:jakarta,cgk;日惹:yogyakarta,yia
柬埔寨|Asia/Phnom_Penh|暹粒:siem reap,吳哥,sai airport;金邊:phnom penh,pnh
寮國|Asia/Vientiane|永珍:vientiane,vte;龍坡邦:luang prabang,lpq
阿聯|Asia/Dubai|杜拜:dubai,dxb;阿布達比:abu dhabi,auh
土耳其|Europe/Istanbul|伊斯坦堡:istanbul,i̇stanbul,saw airport;卡帕多奇亞:cappadocia,göreme,goreme
英國|Europe/London|倫敦:london,heathrow,gatwick,lhr,lgw,stn;愛丁堡:edinburgh,edi;曼徹斯特:manchester;巴斯:bath spa;牛津:oxford;劍橋:cambridge
法國|Europe/Paris|巴黎:paris,cdg,ory;尼斯:nice airport,nce;里昂:lyon,lys;馬賽:marseille;波爾多:bordeaux;史特拉斯堡:strasbourg;亞維儂:avignon
西班牙|Europe/Madrid|巴塞隆納:巴塞羅那,barcelona,bcn;馬德里:madrid,mad airport,barajas;格拉納達:granada,grx;塞維亞:sevilla,seville,塞維利亞,svq;潘普洛納:pamplona,iruña,pna;畢爾包:bilbao,bio airport;瓦倫西亞:valencia,vlc;哥多華:córdoba,cordoba;聖塞巴斯提安:san sebastián,san sebastian,donostia;馬拉加:málaga,malaga,agp;薩拉戈薩:zaragoza;托雷多:toledo;赫羅納:girona
葡萄牙|Europe/Lisbon|里斯本:lisbon,lisboa,lis airport;波多:porto,opo
義大利|Europe/Rome|羅馬:rome,roma,fco,fiumicino;佛羅倫斯:florence,firenze,flr;米蘭:milan,milano,mxp,malpensa;威尼斯:venice,venezia,vce;拿坡里:naples,napoli;比薩:pisa,psa;波隆那:bologna;維洛納:verona;熱那亞:genova,genoa;杜林:torino,turin
德國|Europe/Berlin|慕尼黑:munich,münchen,muc;柏林:berlin,ber airport;法蘭克福:frankfurt,fra airport;漢堡:hamburg;科隆:cologne,köln,koeln;紐倫堡:nürnberg,nuremberg;德勒斯登:dresden;斯圖加特:stuttgart;杜塞道夫:düsseldorf,dusseldorf;萊比錫:leipzig
奧地利|Europe/Vienna|維也納:vienna,wien,vie airport;薩爾斯堡:salzburg,szg;哈修塔特:hallstatt;因斯布魯克:innsbruck
捷克|Europe/Prague|布拉格:prague,praha,prg;庫倫洛夫:český krumlov,cesky krumlov;卡羅維瓦利:karlovy vary
匈牙利|Europe/Budapest|布達佩斯:budapest,bud airport
斯洛伐克|Europe/Bratislava|布拉提斯拉瓦:布拉迪斯拉發,bratislava,bts
瑞士|Europe/Zurich|蘇黎世:zurich,zürich,zrh;日內瓦:geneva,genève,gva;琉森:盧森,lucerne,luzern;因特拉肯:interlaken
荷蘭|Europe/Amsterdam|阿姆斯特丹:amsterdam,schiphol,ams;鹿特丹:rotterdam
比利時|Europe/Brussels|布魯塞爾:brussels,bruxelles,bru;布魯日:bruges,brugge;根特:ghent,gent;安特衛普:antwerp,antwerpen
波蘭|Europe/Warsaw|華沙:warsaw,warszawa;克拉科夫:kraków,krakow
愛爾蘭|Europe/Dublin|都柏林:dublin
克羅埃西亞|Europe/Zagreb|札格瑞布:zagreb;杜布羅夫尼克:dubrovnik
斯洛維尼亞|Europe/Ljubljana|盧比安納:ljubljana
盧森堡|Europe/Luxembourg|盧森堡:luxembourg
丹麥|Europe/Copenhagen|哥本哈根:copenhagen,københavn,cph
瑞典|Europe/Stockholm|斯德哥爾摩:stockholm,arn
挪威|Europe/Oslo|奧斯陸:oslo,osl
芬蘭|Europe/Helsinki|赫爾辛基:helsinki,hel airport
希臘|Europe/Athens|雅典:athens,ath airport;聖托里尼:santorini,jtr
冰島|Atlantic/Reykjavik|雷克雅維克:reykjavik,reykjavík,keflavik,kef
美國|America/New_York|紐約:new york,jfk,ewr,lga;波士頓:boston,bos;華盛頓:washington dc,washington d.c.;邁阿密:miami;奧蘭多:orlando
美國|America/Chicago|芝加哥:chicago,ord
美國|Pacific/Honolulu|檀香山:honolulu,夏威夷,hnl
美國|America/Los_Angeles|洛杉磯:los angeles,lax;舊金山:san francisco,sfo;西雅圖:seattle;拉斯維加斯:las vegas,las airport
加拿大|America/Vancouver|溫哥華:vancouver,yvr
加拿大|America/Toronto|多倫多:toronto,yyz
澳洲|Australia/Melbourne|墨爾本:melbourne,mel airport
澳洲|Australia/Sydney|雪梨:悉尼,sydney,syd
澳洲|Australia/Brisbane|布里斯本:brisbane,bne;黃金海岸:gold coast,ool
紐西蘭|Pacific/Auckland|奧克蘭:auckland,akl;皇后鎮:queenstown,zqn;基督城:christchurch,chc`;
export const CITY = new Map();
const KEYS = [];
for (const l of RAW.trim().split('\n')) {
  const [country, tz, cs] = l.split('|');
  for (const c of cs.split(';')) {
    const [name, al] = c.split(':');
    CITY.set(name, { name, country, tz });
    for (const k of [name, ...(al || '').split(',')]) if (k) KEYS.push([k.toLowerCase(), name]);
  }
}
KEYS.sort((a, b) => b[0].length - a[0].length);
const wordy = /^[\p{Script=Latin}\s'-]+$/u;
// 依出現順序列出文字裡認得的城市
export function citiesIn(text) {
  let t = ` ${String(text || '').toLowerCase().replace(/gare de lyon|gare d'austerlitz/g, x => '-'.repeat(x.length))} `; const hits = [];
  for (const [k, name] of KEYS) {
    let i = -1;
    while ((i = t.indexOf(k, i + 1)) >= 0) {
      if (wordy.test(k) && (/\p{L}/u.test(t[i - 1]) || /\p{L}/u.test(t[i + k.length]))) continue;
      // 三碼機場代碼只認大寫，避免把一般單字當成機場
      if (/^[a-z]{3}$/.test(k) && !String(text).includes(k.toUpperCase())) continue;
      hits.push([i, name]); t = t.slice(0, i) + '\u0000'.repeat(k.length) + t.slice(i + k.length);
    }
  }
  return [...new Set(hits.sort((a, b) => a[0] - b[0]).map(h => h[1]))];
}
export const place = s => CITY.get(s) || CITY.get(citiesIn(s)[0]) || null;

// 英文介面用的城市名：取第一個拉丁字母的別名
addNames(RAW.trim().split('\n').flatMap(l => l.split('|')[2].split(';')).map(c => { const [n, al = ''] = c.split(':'), e = al.split(',').find(a => wordy.test(a) && a.length > 3) || n; return [n, e.replace(/(^|[\s-])\p{L}/gu, x => x.toUpperCase())]; }));
export const cityLabel = c => L(c);
