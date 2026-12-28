/* 空狀態的線條插圖，和載入時的骨架 */
const D = {
  case: '<path d="M22 40h76v48H22zM48 40V28h24v12M22 58h76M34 88v6M86 88v6"/><path d="M52 53h16v10H52z"/><path d="M8 94h104" opacity=".4"/>',
  bin: '<path d="M30 36h60l-6 54H36zM24 36h72M50 36v-8h20v8"/><path d="M8 90h104" opacity=".4"/>',
  find: '<path d="M18 34h64v14a7 7 0 0 0 0 14v14H18V62a7 7 0 0 0 0-14zM62 34v42"/><circle cx="84" cy="70" r="15"/><path d="m95 81 13 13"/>',
  pair: '<circle cx="44" cy="40" r="10"/><path d="M26 90V74a18 18 0 0 1 36 0v16"/><circle cx="80" cy="48" r="8" opacity=".5"/><path d="M66 90V76a14 14 0 0 1 28 0v14" opacity=".5"/><path d="M8 90h104" opacity=".4"/>'
};
export const art = k => `<svg class="art" viewBox="0 0 120 104" aria-hidden="true">${D[k]}</svg>`;
export const bones = '<div class="bones" aria-hidden="true"><i class="bone line"></i><i class="bone slab"></i><i class="bone row"></i><i class="bone row"></i></div>';
