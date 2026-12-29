/* ============================================================
   银龄集市 · 模拟数据与状态模型
   第一版：本地模拟数据，无后端，刷新页面可重置演示
   ============================================================ */

/* ---------- 线性图标库（内联 SVG，高对比、粗线条，适配老人识别） ---------- */
const ICONS = {
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/></svg>`,
  market: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h16l-1 11H5L4 9z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/><path d="M9 13h6"/></svg>`,
  exchange: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h13l-3-3"/><path d="M20 17H7l3 3"/><path d="M17 7v4M7 17v-4"/></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>`,
  points: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 10h6M9 14h6"/></svg>`,
  consult: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 10h8M8 13h5"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>`,
  avatar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="34" height="34"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="28" height="28"><path d="M6 3h4l1.5 4-2.2 1.6a12 12 0 0 0 6.1 6.1L17 12.5l4 1.5v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z"/></svg>`,
  chat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="28" height="28"><path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 10h8M8 13h5"/></svg>`,
  staff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="34" height="34"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>`,
  onekey: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="30" height="30"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 18.5h4"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="24" height="24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/></svg>`
};

/* ---------- 商品插画（内联 SVG，避免外部图片失效） ---------- */
const ART = {
  thermos: `<svg viewBox="0 0 100 100" aria-hidden="true">
    <rect x="34" y="18" width="32" height="10" rx="3" fill="#7A5C3E"/>
    <rect x="30" y="27" width="40" height="8" rx="3" fill="#D48E22"/>
    <rect x="31" y="35" width="38" height="52" rx="9" fill="#E8A838" stroke="#4A3420" stroke-width="3"/>
    <rect x="38" y="44" width="24" height="20" rx="4" fill="#FFFDF8" stroke="#4A3420" stroke-width="2"/>
    <path d="M44 54h12M50 48v12" stroke="#D48E22" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M31 78h38" stroke="#D48E22" stroke-width="3"/>
  </svg>`,
  slippers: `<svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M18 62c0-9 8-14 16-12l14 5c4 2 6 6 6 11v6H18v-10z" fill="#E8A838" stroke="#4A3420" stroke-width="3" stroke-linejoin="round"/>
    <path d="M18 62c6-4 14-4 22 0" fill="none" stroke="#7A5C3E" stroke-width="3"/>
    <path d="M46 48c0-9 8-14 16-12l14 5c4 2 6 6 6 11v6H46v-10z" fill="#D48E22" stroke="#4A3420" stroke-width="3" stroke-linejoin="round"/>
    <path d="M46 48c6-4 14-4 22 0" fill="none" stroke="#4A3420" stroke-width="3"/>
  </svg>`,
  glasses: `<svg viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="30" cy="55" r="16" fill="#FFFDF8" stroke="#4A3420" stroke-width="3.5"/>
    <circle cx="70" cy="55" r="16" fill="#FFFDF8" stroke="#4A3420" stroke-width="3.5"/>
    <path d="M46 52c2-4 6-4 8 0" fill="none" stroke="#4A3420" stroke-width="3.5"/>
    <path d="M14 52l-6-4M86 52l6-4" fill="none" stroke="#7A5C3E" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`,
  bag: `<svg viewBox="0 0 100 100" aria-hidden="true">
    <path d="M24 34h52l-5 50H29l-5-50z" fill="#E8A838" stroke="#4A3420" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M38 34V26a12 12 0 0 1 24 0v8" fill="none" stroke="#4A3420" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M36 56h28" stroke="#FFFDF8" stroke-width="4" stroke-linecap="round"/>
  </svg>`
};

/* ---------- 状态常量 ---------- */
const STATUS = {
  NONE: '未申请',
  PENDING: '待交接',
  DONE: '交接完成',
  CANCELLED: '已取消',
  REFUNDED: '积分退回'
};

/* ---------- 预约与交接配置 ---------- */
const CONFIG = {
  appointmentSlots: [
    '明天上午 9:00 — 11:00',
    '明天下午 14:00 — 16:00',
    '后天上午 9:00 — 11:00'
  ],
  place: '社区居委会一楼服务台',
  servicePhone: '010-8888-6688',
  staffName: '李阿姨',
  staffDuty: '银龄集市社区服务专员',
  staffTime: '周一至周五 9:00 — 17:00',
  demoVerifyCode: '123456'   // 演示验证码，仅用于本地模拟登录
};

/* ---------- 常见问题 ---------- */
const FAQ = [
  {
    q: '积分可以换现金吗？',
    a: '不可以。积分仅用于兑换「银龄集市」里的社区物品，不兑换现金，也不能转让买卖。'
  },
  {
    q: '怎么获得积分？',
    a: '参加社区活动、把闲置物品转赠给邻里，都可以获得积分，工作人员会帮您登记入账。'
  },
  {
    q: '申请兑换后积分马上就没了吗？',
    a: '不会。申请成功后积分只是「已预扣」，暂时不能用；等社区工作人员把物品交给您、确认交接完成后，才会正式扣除。'
  },
  {
    q: '到了预约时间，到哪里领东西？',
    a: '请到「社区居委会一楼服务台」，出示「我的兑换」里的记录，由工作人员核对后交给您。'
  },
  {
    q: '联系人工咨询能帮处理网购售后吗？',
    a: '不能。人工咨询只解答「银龄集市」的使用、积分规则、兑换流程和交接问题，不处理其他网购售后。'
  }
];

/* ---------- 初始模拟数据 ---------- */
function createInitialState() {
  return {
    user: {
      name: '陈奶奶',
      role: '社区用户',
      level: '银龄之星',
      avatar: 'avatar'
    },
    // 商品列表：保温杯为核心演示商品；老花镜 30 积分用于演示「积分不足」
    products: [
      { id: 'p1', name: '保温杯', points: 10, stock: 8, art: 'thermos', status: '可兑换', note: '不锈钢真空保温，轻便耐用' },
      { id: 'p2', name: '棉布拖鞋', points: 15, stock: 5, art: 'slippers', status: '可兑换', note: '软底防滑，居家穿着舒适' },
      { id: 'p3', name: '老花镜', points: 30, stock: 3, art: 'glasses', status: '可兑换', note: '轻便树脂镜片，阅读清晰' },
      { id: 'p4', name: '便携购物袋', points: 10, stock: 10, art: 'bag', status: '可兑换', note: '结实大容量，买菜提物方便' }
    ],
    // 积分记录：earn 获得、deduct 扣除（预扣/已扣除/已退回）、refund 退回说明
    pointRecords: [
      { id: 'r1', kind: 'earn', title: '参与社区活动', amount: 10, status: '已入账', date: '2026-12-20 09:30' },
      { id: 'r2', kind: 'earn', title: '闲置转赠', amount: 10, status: '已入账', date: '2026-12-24 15:00' }
    ],
    // 兑换记录
    exchanges: [],
    // 交接记录（工作人员确认交接后生成）
    handovers: [],
    // 在线留言
    messages: []
  };
}

/* ---------- 日期格式化 ---------- */
function nowText() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* ---------- 积分账目计算（由记录状态派生，保证账目一致） ---------- */
function calcPoints(state) {
  let earned = 0, deducted = 0, frozen = 0;
  state.pointRecords.forEach(r => {
    if (r.kind === 'earn') earned += r.amount;
    if (r.kind === 'deduct') {
      if (r.status === '已扣除') deducted += Math.abs(r.amount);
      if (r.status === '已预扣') frozen += Math.abs(r.amount);
    }
  });
  return {
    earned,
    deducted,
    frozen,
    available: earned - deducted - frozen
  };
}
