/* ============================================================
   售护 · 二维码生成脚本
   用法：node tools/generate-qr.js [目标网址]
   默认生成演示占位网址，部署后传入真实网址重新运行即可。
   产出：
     assets/qrcode.png          纯二维码（深棕/米白，方便单独使用）
     assets/qrcode.svg          纯二维码矢量版
     assets/qrcode-poster.svg   适老化社区张贴海报（矢量）
     assets/qrcode-poster.png   适老化社区张贴海报（位图，扫码最稳）
   注：海报二维码采用整数坐标 + crispEdges，避免缩放/打印产生缝隙导致扫不出。
   ============================================================ */
const QR = require('qrcode');
const fs = require('fs');
const path = require('path');
let Resvg = null;
try { Resvg = require('@resvg/resvg-js').Resvg; } catch (e) { /* 可选依赖 */ }

const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'assets');
const TARGET_URL = process.argv[2] || 'https://123456xsggd.github.io/yinling-market/';

// 配色（黄 #fefbb4 为主 / 紫 #b5a4cb 为辅 / 米白 #feffea，取自「紫薯奶方」色卡）
const DARK = '#362A47';      // 深紫模块（高对比，保证可扫）
const LIGHT = '#FFFDF8';     // 米白底
const YELLOW = '#FEFBB4';    // 黄（顶部品牌区，主色）
const YELLOW_DEEP = '#8E7AAE';
const YELLOW_SOFT = '#B5A4CB'; // 紫（提示框，辅助色）
const CREAM = '#FEFFEA';     // 米白背景
const BROWN = '#362A47';     // 深紫文字
const BROWN_MID = '#7A6B90'; // 中紫次要文字

const FONT = '"PingFang SC","Microsoft YaHei","Heiti SC",sans-serif';
const FONT_TITLE = '"Songti SC","STSong","SimSun",serif';

// 用连续路径合并所有模块，避免相邻色块之间的抗锯齿缝隙（最关键）
function drawModules(qr, x0, y0, cell) {
  const n = qr.modules.size;
  const data = qr.modules.data;
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (data[r * n + c]) {
        const x = Math.round(x0 + c * cell);
        const y = Math.round(y0 + r * cell);
        const s = Math.round(cell);
        d += `M${x} ${y}h${s}v${s}h-${s}z`;
      }
    }
  }
  return `<path d="${d}" fill="${DARK}" shape-rendering="crispEdges"/>`;
}

async function main() {
  const qr = QR.create(TARGET_URL, { errorCorrectionLevel: 'M' });
  const n = qr.modules.size;
  const quiet = 4; // 静区

  // 1) 纯二维码 SVG（矢量）
  const cell = 8;
  const total = (n + quiet * 2) * cell;
  const pureSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${total}" height="${total}">
    <rect width="${total}" height="${total}" fill="${LIGHT}"/>
    ${drawModules(qr, quiet * cell, quiet * cell, cell)}
  </svg>`;
  fs.writeFileSync(path.join(ASSETS, 'qrcode.svg'), pureSvg, 'utf8');

  // 2) 纯二维码 PNG（高清，方便单独打印/使用）
  await QR.toFile(path.join(ASSETS, 'qrcode.png'), TARGET_URL, {
    width: 720,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: DARK, light: LIGHT }
  });

  // 3) 社区张贴海报 SVG（适老化：大字号、宽留白、高对比）
  // 整数 cell 保证坐标全为整数，配合 path + crispEdges 消除缝隙
  const W = 620, H = 990;
  const qrCell = 8;
  const qrSize = (n + quiet * 2) * qrCell;
  const qrX = (W - qrSize) / 2;
  const qrY = 258;

  // 购物袋图标（复用首页视觉）
  const bag = `<g transform="translate(${W/2 - 34}, 26)" stroke="${BROWN}" stroke-width="3.2" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <path d="M8 22h52l-5 44H13L8 22z"/>
    <path d="M22 22V16a12 12 0 0 1 24 0v6"/>
  </g>`;

  const poster = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <defs>
      <clipPath id="card"><rect x="0" y="0" width="${W}" height="${H}" rx="28"/></clipPath>
    </defs>
    <g clip-path="url(#card)">
      <rect width="${W}" height="${H}" fill="${CREAM}"/>
      <!-- 顶部紫色品牌区 -->
      <path d="M0 0h${W}v230H0z" fill="${YELLOW}"/>
      <path d="M0 226h${W}v4H0z" fill="${YELLOW_DEEP}"/>
      ${bag}
      <text x="${W/2}" y="158" text-anchor="middle" font-family='${FONT_TITLE}' font-size="56" font-weight="700" letter-spacing="6" fill="${BROWN}">售护</text>
      <text x="${W/2}" y="202" text-anchor="middle" font-family='${FONT}' font-size="24" fill="${BROWN}" opacity="0.9">社区积分兑换 · 温暖邻里</text>

      <!-- 二维码白卡片 -->
      <rect x="46" y="${qrY - 26}" width="${W - 92}" height="${qrSize + 52}" rx="22" fill="${LIGHT}" stroke="${YELLOW}" stroke-width="3"/>
      <rect x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}" fill="${LIGHT}"/>
      ${drawModules(qr, qrX + quiet * qrCell, qrY + quiet * qrCell, qrCell)}

      <!-- 扫码引导 -->
      <text x="${W/2}" y="${qrY + qrSize + 84}" text-anchor="middle" font-family='${FONT}' font-size="38" font-weight="700" fill="${BROWN}">扫码打开售护</text>
      <text x="${W/2}" y="${qrY + qrSize + 128}" text-anchor="middle" font-family='${FONT}' font-size="22" fill="${BROWN_MID}">微信扫一扫，或长按识别二维码</text>

      <!-- 温馨提示 -->
      <rect x="46" y="${qrY + qrSize + 168}" width="${W - 92}" height="150" rx="18" fill="${YELLOW_SOFT}" stroke="${YELLOW_DEEP}" stroke-width="2"/>
      <text x="72" y="${qrY + qrSize + 208}" font-family='${FONT}' font-size="24" font-weight="700" fill="${BROWN}">温馨提示</text>
      <text x="72" y="${qrY + qrSize + 248}" font-family='${FONT}' font-size="20" fill="${BROWN}">· 积分仅用于兑换社区物品，不兑换现金</text>
      <text x="72" y="${qrY + qrSize + 282}" font-family='${FONT}' font-size="20" fill="${BROWN}">· 如需帮助，请联系社区工作人员</text>

      <!-- 服务电话 -->
      <text x="${W/2}" y="${H - 34}" text-anchor="middle" font-family='${FONT}' font-size="20" fill="${BROWN_MID}">社区服务电话：010-8888-6688</text>
    </g>
    <rect x="0" y="0" width="${W}" height="${H}" rx="28" fill="none" stroke="${YELLOW_DEEP}" stroke-width="4"/>
  </svg>`;
  fs.writeFileSync(path.join(ASSETS, 'qrcode-poster.svg'), poster, 'utf8');

  // 4) 海报位图 PNG（微信扫一扫对位图识别最稳定，适合打印张贴）
  if (Resvg) {
    const resvg = new Resvg(poster, { fitTo: { mode: 'width', value: 1240 } });
    fs.writeFileSync(path.join(ASSETS, 'qrcode-poster.png'), resvg.render().asPng());
  }

  console.log('二维码已生成，目标网址：' + TARGET_URL);
  console.log(' - assets/qrcode.png');
  console.log(' - assets/qrcode.svg');
  console.log(' - assets/qrcode-poster.svg');
  console.log(' - assets/qrcode-poster.png' + (Resvg ? '' : '（未安装 @resvg/resvg-js，跳过）'));
}

main().catch(err => { console.error(err); process.exit(1); });
