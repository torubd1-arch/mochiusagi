// 地球データバトル Service Worker（ビルド時に生成。バージョンとプリキャッシュ一覧はビルドで埋め込む）
const VERSION = '3d5c8fb3c80b';
const CACHE = `wdb-${VERSION}`;
const FILES = ["./","assets/index-B91R9JA3.js","assets/index-CoizJ-rV.css","assets/local-SCyEuU5Q.js","assets/supabase-D4k0ALHs.js","data/countries.json","data/meta.json","data/stats.json","data/values.json","data/worldmap.json","flags/AFG.svg","flags/AGO.svg","flags/ALB.svg","flags/AND.svg","flags/ARE.svg","flags/ARG.svg","flags/ARM.svg","flags/ATG.svg","flags/AUS.svg","flags/AUT.svg","flags/AZE.svg","flags/BDI.svg","flags/BEL.svg","flags/BEN.svg","flags/BFA.svg","flags/BGD.svg","flags/BGR.svg","flags/BHR.svg","flags/BHS.svg","flags/BIH.svg","flags/BLR.svg","flags/BLZ.svg","flags/BOL.svg","flags/BRA.svg","flags/BRB.svg","flags/BRN.svg","flags/BTN.svg","flags/BWA.svg","flags/CAF.svg","flags/CAN.svg","flags/CHE.svg","flags/CHL.svg","flags/CHN.svg","flags/CIV.svg","flags/CMR.svg","flags/COD.svg","flags/COG.svg","flags/COL.svg","flags/COM.svg","flags/CPV.svg","flags/CRI.svg","flags/CUB.svg","flags/CYP.svg","flags/CZE.svg","flags/DEU.svg","flags/DJI.svg","flags/DMA.svg","flags/DNK.svg","flags/DOM.svg","flags/DZA.svg","flags/ECU.svg","flags/EGY.svg","flags/ERI.svg","flags/ESP.svg","flags/EST.svg","flags/ETH.svg","flags/FIN.svg","flags/FJI.svg","flags/FRA.svg","flags/FSM.svg","flags/GAB.svg","flags/GBR.svg","flags/GEO.svg","flags/GHA.svg","flags/GIN.svg","flags/GMB.svg","flags/GNB.svg","flags/GNQ.svg","flags/GRC.svg","flags/GRD.svg","flags/GTM.svg","flags/GUY.svg","flags/HND.svg","flags/HRV.svg","flags/HTI.svg","flags/HUN.svg","flags/IDN.svg","flags/IND.svg","flags/IRL.svg","flags/IRN.svg","flags/IRQ.svg","flags/ISL.svg","flags/ISR.svg","flags/ITA.svg","flags/JAM.svg","flags/JOR.svg","flags/JPN.svg","flags/KAZ.svg","flags/KEN.svg","flags/KGZ.svg","flags/KHM.svg","flags/KIR.svg","flags/KNA.svg","flags/KOR.svg","flags/KWT.svg","flags/LAO.svg","flags/LBN.svg","flags/LBR.svg","flags/LBY.svg","flags/LCA.svg","flags/LIE.svg","flags/LKA.svg","flags/LSO.svg","flags/LTU.svg","flags/LUX.svg","flags/LVA.svg","flags/MAR.svg","flags/MCO.svg","flags/MDA.svg","flags/MDG.svg","flags/MDV.svg","flags/MEX.svg","flags/MHL.svg","flags/MKD.svg","flags/MLI.svg","flags/MLT.svg","flags/MMR.svg","flags/MNE.svg","flags/MNG.svg","flags/MOZ.svg","flags/MRT.svg","flags/MUS.svg","flags/MWI.svg","flags/MYS.svg","flags/NAM.svg","flags/NER.svg","flags/NGA.svg","flags/NIC.svg","flags/NLD.svg","flags/NOR.svg","flags/NPL.svg","flags/NRU.svg","flags/NZL.svg","flags/OMN.svg","flags/PAK.svg","flags/PAN.svg","flags/PER.svg","flags/PHL.svg","flags/PLW.svg","flags/PNG.svg","flags/POL.svg","flags/PRK.svg","flags/PRT.svg","flags/PRY.svg","flags/PSE.svg","flags/QAT.svg","flags/ROU.svg","flags/RUS.svg","flags/RWA.svg","flags/SAU.svg","flags/SDN.svg","flags/SEN.svg","flags/SGP.svg","flags/SLB.svg","flags/SLE.svg","flags/SLV.svg","flags/SMR.svg","flags/SOM.svg","flags/SRB.svg","flags/SSD.svg","flags/STP.svg","flags/SUR.svg","flags/SVK.svg","flags/SVN.svg","flags/SWE.svg","flags/SWZ.svg","flags/SYC.svg","flags/SYR.svg","flags/TCD.svg","flags/TGO.svg","flags/THA.svg","flags/TJK.svg","flags/TKM.svg","flags/TLS.svg","flags/TON.svg","flags/TTO.svg","flags/TUN.svg","flags/TUR.svg","flags/TUV.svg","flags/TZA.svg","flags/UGA.svg","flags/UKR.svg","flags/URY.svg","flags/USA.svg","flags/UZB.svg","flags/VAT.svg","flags/VCT.svg","flags/VEN.svg","flags/VNM.svg","flags/VUT.svg","flags/WSM.svg","flags/YEM.svg","flags/ZAF.svg","flags/ZMB.svg","flags/ZWE.svg","icons/icon-192.png","icons/icon-512.png","icons/icon.svg","index.html","manifest.webmanifest"];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('wdb-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // ページ本体はネットワーク優先（更新を早く反映）、それ以外はキャッシュ優先
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./', copy));
        return res;
      }).catch(() => caches.match('./')),
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
