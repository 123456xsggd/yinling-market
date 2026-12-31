/* ============================================================
   售护 · 交互逻辑
   核心流程：查看商品 → 申请兑换 → 查看预约 → 确认交接 → 查看积分记录
   ============================================================ */

(function () {
  'use strict';

  /* ---------- 本地账号存储（localStorage，手机号注册/登录） ---------- */
  const ACCOUNTS_KEY = 'yinling_market_accounts_v1';
  const SESSION_KEY = 'yinling_market_session_v1';
  const UPLOADS_KEY = 'yinling_market_uploads_v1'; // 所有用户共享的上传商品池（本地演示）
  const DEMO_PHONE = '13800138000';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function hashPwd(str, salt) {
    let h = 2166136261 >>> 0;
    const s = salt + ':' + str;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16);
  }

  function readAccounts() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function writeAccounts(accounts) {
    try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts)); } catch (e) {}
    if (window.CloudStore && CloudStore.isReady()) CloudStore.save('accounts', accounts);
  }

  function readSession() {
    try { return localStorage.getItem(SESSION_KEY) || ''; } catch (e) { return ''; }
  }

  function writeSession(phone) {
    try { if (phone) localStorage.setItem(SESSION_KEY, phone); else localStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  function readUploads() {
    try {
      const raw = localStorage.getItem(UPLOADS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function writeUploads(list) {
    try { localStorage.setItem(UPLOADS_KEY, JSON.stringify(list)); } catch (e) {}
    if (window.CloudStore && CloudStore.isReady()) CloudStore.save('uploads', list);
  }

  // 全部商品 = 社区预置商品 + 所有用户上传的商品
  function getAllProducts() {
    return state.products.concat(readUploads());
  }

  function findProduct(id) {
    return getAllProducts().find(p => p.id === id);
  }

  // 商品图片：上传商品用 dataURL 图片，预置商品用内置插画
  function productArt(p) {
    if (p && p.img) return `<img class="product-photo" src="${p.img}" alt="${esc(p.name)}" />`;
    return ART[p && p.art] || ART.bag;
  }

  function ensureDemoAccount(accounts) {
    if (!accounts.some(a => a.phone === DEMO_PHONE)) {
      const salt = 'yl-demo';
      accounts.push({
        phone: DEMO_PHONE,
        name: '陈奶奶',
        role: '社区用户',
        level: '社区用户',
        salt,
        pwdHash: hashPwd('123456', salt),
        isDemo: true,
        data: createInitialState()
      });
      writeAccounts(accounts);
    }
    return accounts;
  }

  // 每个账号独立保存自己的积分与兑换数据
  function loadAccountState(acc) {
    const base = createInitialState();
    if (acc && acc.data) {
      try {
        state = Object.assign(base, JSON.parse(JSON.stringify(acc.data)));
      } catch (e) { state = base; }
      state.user.name = acc.name || '社区用户';
      state.user.role = acc.role || '社区用户';
      // 兼容旧版本会员等级文案，改为用户身份（不设会员等级）
      const lv = acc.level || '社区用户';
      state.user.level = lv === '银龄之星' ? '社区用户' : (lv === '新会员' ? '新用户' : lv);
    } else {
      state = base;
    }
  }

  function saveCurrentAccount() {
    if (!ui.currentPhone || !ui.loggedIn) return;
    const accounts = readAccounts();
    const acc = accounts.find(a => a.phone === ui.currentPhone);
    if (acc) {
      acc.data = JSON.parse(JSON.stringify(state));
      acc.name = state.user.name;
      writeAccounts(accounts);
    }
  }

  let state = createInitialState();
  const ui = {
    page: 'login',       // 启动先显示登录页
    loggedIn: false,
    loginMode: 'onekey', // 'onekey' | 'login' | 'register'
    currentPhone: '',    // 当前登录账号手机号
    stack: [],           // 非 tab 页导航栈，用于返回
    productId: null,     // 当前详情页商品
    resultType: null,    // 'apply' | 'handover'
    resultExchange: null,
    filter: '全部',
    modalSlot: CONFIG.appointmentSlots[0],
    modalProductId: null,
    uploadImage: '',      // 上传物品的照片（压缩后 dataURL）
    toastTimer: null
  };

  const TABS = [
    { key: 'home', label: '首页', icon: 'home' },
    { key: 'market', label: '集市', icon: 'market' },
    { key: 'exchanges', label: '兑换', icon: 'exchange' },
    { key: 'points', label: '我的', icon: 'user' }
  ];
  const TAB_KEYS = TABS.map(t => t.key);

  const PAGE_TITLES = {
    login: '售护',
    home: '售护',
    market: '商品集市',
    detail: '商品详情',
    points: '积分中心',
    exchanges: '我的兑换',
    consult: '人工咨询',
    qrposter: '社区推广码',
    upload: '上传物品',
    myuploads: '我上传的物品',
    applySuccess: '申请成功',
    handoverDone: '交接完成'
  };

  const $ = id => document.getElementById(id);
  const phoneEl = $('phone');
  const topbarEl = $('topbar');
  const pagesEl = $('pages');
  const topbarTitleEl = $('topbar-title');
  const topbarBackEl = $('btn-back');
  const topbarRightEl = $('topbar-right');
  const tabbarEl = $('tabbar');
  const modalRoot = $('modal-root');
  const toastRoot = $('toast-root');

  /* ---------- 操作反馈 ---------- */
  function toast(msg, type) {
    toastRoot.hidden = false;
    toastRoot.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'toast' + (type === 'warn' ? ' warn' : '');
    box.textContent = msg;
    toastRoot.appendChild(box);
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => { toastRoot.hidden = true; }, 2800);
  }

  /* ---------- 导航 ---------- */
  function go(page, opts) {
    opts = opts || {};
    if (TAB_KEYS.includes(page)) {
      ui.stack = [];
    } else if (ui.page !== page) {
      // 详情页 / 结果页 / 咨询页入栈
      ui.stack.push(ui.page);
    }
    ui.page = page;
    if (opts.productId) ui.productId = opts.productId;
    if (opts.resultType) ui.resultType = opts.resultType;
    if (opts.resultExchange) ui.resultExchange = opts.resultExchange;
    render();
    pagesEl.scrollTop = 0;
  }

  function back() {
    const prev = ui.stack.pop() || 'home';
    ui.page = prev;
    render();
    pagesEl.scrollTop = 0;
  }

  /* ---------- 顶部栏与底部导航 ---------- */
  function renderChrome() {
    // 登录页不显示顶部栏与底部导航，让画面更简洁
    const isLogin = ui.page === 'login';
    topbarEl.hidden = isLogin;
    tabbarEl.hidden = isLogin;
    if (isLogin) return;

    topbarTitleEl.textContent = PAGE_TITLES[ui.page] || '售护';
    topbarBackEl.hidden = TAB_KEYS.includes(ui.page);
    // 首页显示购物袋图标，其他页留空
    topbarRightEl.innerHTML = ui.page === 'home'
      ? `<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" class="bag-icon">
           <path d="M5 8h14l-1.2 12H6.2L5 8z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
           <path d="M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
         </svg>`
      : '';

    const activeTab = TAB_KEYS.includes(ui.page) ? ui.page : (ui.stack[0] || 'home');
    tabbarEl.innerHTML = TABS.map(t =>
      `<button class="tab-item ${activeTab === t.key ? 'active' : ''}" data-action="tab" data-page="${t.key}" type="button">
         ${ICONS[t.icon]}<span>${t.label}</span>
       </button>`
    ).join('');
  }

  /* ---------- 各类状态标签 ---------- */
  function statusTag(status) {
    const map = {
      '可兑换': 'tag-ok',
      '积分不足': 'tag-gray',
      '已兑完': 'tag-gray',
      [STATUS.PENDING]: 'tag-wait',
      [STATUS.DONE]: 'tag-done',
      [STATUS.CANCELLED]: 'tag-gray',
      [STATUS.REFUNDED]: 'tag-refund'
    };
    return `<span class="tag ${map[status] || 'tag-yellow'}">${status}</span>`;
  }

  function pointsTag(status) {
    const map = { '已预扣': 'tag-wait', '已扣除': 'tag-done', '已退回': 'tag-refund', '已入账': 'tag-done' };
    return `<span class="tag ${map[status] || 'tag-yellow'}">${status}</span>`;
  }

  /* ---------- 页面：登录 ---------- */
  function renderLogin() {
    const mode = ui.loginMode;
    let form = '';
    if (mode === 'register') {
      form = `
        <div class="login-form">
          <label class="input-label" for="reg-name">怎么称呼您</label>
          <input class="login-input" id="reg-name" type="text" maxlength="12" placeholder="例如：陈奶奶、王爷爷" />

          <label class="input-label" for="reg-phone">手机号码</label>
          <input class="login-input" id="reg-phone" type="tel" inputmode="numeric" maxlength="11" placeholder="请输入11位手机号" />

          <label class="input-label" for="reg-pwd">设置密码</label>
          <input class="login-input" id="reg-pwd" type="password" maxlength="20" placeholder="至少6位，请记牢" />

          <label class="input-label" for="reg-pwd2">再输一次密码</label>
          <input class="login-input" id="reg-pwd2" type="password" maxlength="20" placeholder="请再输入一次密码" />

          <button class="btn btn-primary" type="button" data-action="do-register">注册并登录</button>
          <button class="btn btn-outline" type="button" data-action="show-login">已有账号？去登录</button>
          <button class="btn btn-outline" type="button" data-action="back-onekey">返回</button>
        </div>`;
    } else if (mode === 'login') {
      form = `
        <div class="login-form">
          <label class="input-label" for="login-phone">手机号码</label>
          <input class="login-input" id="login-phone" type="tel" inputmode="numeric" maxlength="11" placeholder="请输入11位手机号" />

          <label class="input-label" for="login-pwd">密码</label>
          <input class="login-input" id="login-pwd" type="password" maxlength="20" placeholder="请输入密码" />

          <button class="btn btn-primary" type="button" data-action="do-login">登录</button>
          <button class="btn btn-outline" type="button" data-action="show-register">没有账号？注册新账号</button>
          <button class="btn btn-outline" type="button" data-action="back-onekey">返回</button>
        </div>`;
    } else {
      form = `
        <button class="btn btn-primary login-main-btn" type="button" data-action="show-login">
          ${ICONS.onekey}<span style="margin-left:12px;">手机号登录</span>
        </button>
        <button class="btn btn-soft" type="button" data-action="show-register">注册新账号</button>
        <div class="login-or"><span>或快速体验</span></div>
        <button class="btn btn-outline" type="button" data-action="onekey-login">一键登录（演示账号：陈奶奶）</button>`;
    }

    return `
      <section class="page login-page">
        <div class="login-brand">
          <div class="login-brand-bag">
            <svg viewBox="0 0 24 24" width="52" height="52" aria-hidden="true">
              <path d="M5 8h14l-1.2 12H6.2L5 8z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
              <path d="M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
            </svg>
          </div>
          <h1 class="login-brand-title">售护</h1>
          <p class="login-brand-sub">社区积分兑换 · 温暖邻里</p>
        </div>

        <div class="card login-card">
          <div class="login-welcome">${mode === 'register' ? '注册新账号' : (mode === 'login' ? '账号登录' : '欢迎使用售护')}</div>
          ${form}
        </div>

        <div class="login-safety">
          <div class="login-safety-title">${ICONS.shield}<span style="margin-left:8px;">安全提醒</span></div>
          <p>登录仅用于查看积分与兑换物品。社区工作人员不会向您索要银行卡号、密码或短信验证码，请勿轻信陌生来电。</p>
          <a class="login-phone-link" href="tel:${CONFIG.servicePhone}">需要帮助？拨打服务电话 ${CONFIG.servicePhone}</a>
        </div>
        <p class="login-demo-note">账号信息保存在本机浏览器 · 注册后即可使用手机号登录</p>
      </section>`;
  }

  /* ---------- 页面：首页 ---------- */
  function renderHome() {
    const entries = [
      { key: 'market', label: '商品集市', sub: '看看能换什么', icon: 'market', action: 'tab', page: 'market' },
      { key: 'points', label: '积分中心', sub: '查余额与记录', icon: 'points', action: 'tab', page: 'points' },
      { key: 'exchanges', label: '我的兑换', sub: '看预约与交接', icon: 'exchange', action: 'tab', page: 'exchanges' },
      { key: 'consult', label: '人工咨询', sub: '使用帮助与留言', icon: 'consult', action: 'nav', page: 'consult' }
    ];
    return `
      <section class="page">
        <div class="home-greeting">
          <div class="avatar-mini">${ICONS.avatar}</div>
          <div>
            <div class="hi-title">${esc(state.user.name)}，您好</div>
            <div class="hi-sub">欢迎来到售护</div>
          </div>
        </div>

        <div class="entry-grid">
          ${entries.map(e => `
            <button class="entry-card" type="button" data-action="${e.action}" data-page="${e.page}">
              <span class="entry-icon">${ICONS[e.icon]}</span>
              <span class="entry-label">${e.label}</span>
              <span class="entry-sub">${e.sub}</span>
            </button>
          `).join('')}
        </div>

        <div class="notice-box">
          <div class="notice-title">温馨提示</div>
          <ul class="notice-list">
            <li>积分仅用于兑换社区物品，不兑换现金。</li>
            <li>人工咨询仅提供“售护”使用帮助，不处理网购售后。</li>
          </ul>
        </div>
      </section>`;
  }

  /* ---------- 页面：商品集市 ---------- */
  function renderMarket() {
    const pts = calcPoints(state);
    const products = getAllProducts();
    return `
      <section class="page">
        <h2 class="section-title">社区可兑换物品</h2>
        <p class="tiny-note" style="margin:-6px 0 16px;">您当前可用积分：<strong>${pts.available} 积分</strong></p>
        <button class="btn btn-primary" type="button" data-action="nav" data-page="upload" style="margin-bottom:18px;">
          ${ICONS.plus}<span style="margin-left:10px;">上传物品到集市</span>
        </button>
        <div class="product-grid">
          ${products.map(p => {
            const lack = pts.available < p.points;
            const soldOut = p.stock <= 0;
            const st = soldOut ? '已兑完' : (lack ? '积分不足' : '可兑换');
            return `
              <button class="product-card" type="button" data-action="detail" data-id="${esc(p.id)}" style="text-align:left;">
                <div class="product-thumb">${productArt(p)}</div>
                <div class="product-body">
                  <div class="product-name">${esc(p.name)}</div>
                  <div class="product-points">${p.points} <small>积分</small></div>
                  <div class="product-meta">
                    ${statusTag(st)}
                    <span class="tiny-note">库存 ${p.stock}</span>
                  </div>
                  ${p.uploader ? `<span class="tiny-note">由 ${esc(p.uploader)} 上传</span>` : ''}
                </div>
              </button>`;
          }).join('')}
        </div>
      </section>`;
  }

  /* ---------- 页面：商品详情 ---------- */
  function renderDetail() {
    const p = findProduct(ui.productId);
    if (!p) return renderMarket();
    const pts = calcPoints(state);
    const lack = pts.available < p.points;
    const soldOut = p.stock <= 0;
    const st = soldOut ? '已兑完' : (lack ? '积分不足' : '可兑换');
    const canApply = !lack && !soldOut;

    return `
      <section class="page">
        <div class="detail-hero">${productArt(p)}</div>
        <div class="detail-name">${esc(p.name)}</div>
        <div style="margin-top:12px;">${statusTag(st)} <span class="tiny-note" style="margin-left:8px;">库存 ${p.stock} 件</span></div>
        <div class="detail-points">${p.points} <small>积分</small></div>

        <div class="card">
          <div class="detail-rows">
            <div class="detail-row"><span class="k">物品说明</span><span class="v">${esc(p.note)}</span></div>
            ${p.uploader ? `<div class="detail-row"><span class="k">上传邻居</span><span class="v">${esc(p.uploader)}</span></div>` : ''}
            <div class="detail-row"><span class="k">交接地点</span><span class="v">${CONFIG.place}</span></div>
            <div class="detail-row"><span class="k">可用积分</span><span class="v">${pts.available} 积分</span></div>
          </div>
        </div>

        <div style="margin-top:20px;">
          ${lack ? `<div class="shortage-tip">积分不足，可通过参与社区活动或闲置转赠获得积分</div>` : ''}
          ${soldOut ? `<div class="shortage-tip">本物品已兑完，请看看其他物品</div>` : ''}
          <button class="btn ${canApply ? 'btn-primary' : 'btn-disabled'}" type="button"
            ${canApply ? `data-action="open-confirm" data-id="${p.id}"` : 'disabled'}>
            ${canApply ? '申请兑换' : (soldOut ? '暂不可兑换' : '积分不足')}
          </button>
          <p class="tiny-note" style="margin-top:12px;text-align:center;">申请后积分先预扣，交接完成后才正式扣除</p>
        </div>
      </section>`;
  }

  /* ---------- 页面：积分中心（我的） ---------- */
  function renderPoints() {
    const pts = calcPoints(state);
    return `
      <section class="page">
        <div class="points-hero">
          <div class="points-user">
            <div class="avatar-lg">${ICONS.avatar}</div>
            <div>
              <div class="user-name">${esc(state.user.name)}</div>
              <div class="user-level">${esc(state.user.level)}</div>
              <div class="user-phone">${esc(ui.currentPhone)}</div>
            </div>
          </div>
          <div class="points-balance">
            <span class="num">${pts.available}</span>
            <span class="lbl">可用积分</span>
          </div>
          ${pts.frozen > 0
            ? `<div class="points-frozen">另有 ${pts.frozen} 积分已预扣，交接完成后扣除</div>`
            : `<div class="points-frozen">${state.user.role} · 暂无预扣积分</div>`}
        </div>

        <h2 class="section-title">积分记录</h2>
        ${state.pointRecords.length === 0
          ? `<div class="empty-box"><div class="empty-title">暂无积分记录</div></div>`
          : state.pointRecords.slice().reverse().map(r => {
              const isPlus = r.amount > 0;
              return `
                <div class="record-item">
                  <div class="record-main">
                    <div class="record-title">${r.title}</div>
                    <div class="record-date">${r.date}</div>
                  </div>
                  <div class="record-side">
                    <div class="record-amount ${isPlus ? 'plus' : 'minus'}">${isPlus ? '+' : '-'}${Math.abs(r.amount)} 积分</div>
                    <div class="record-status">${r.status}</div>
                  </div>
                </div>`;
            }).join('')}

        <div class="quick-links">
          <button class="link-row" type="button" data-action="tab" data-page="exchanges">
            <span>查看我的兑换</span><span class="arrow">›</span>
          </button>
          <button class="link-row" type="button" data-action="nav" data-page="consult">
            <span>人工咨询</span><span class="arrow">›</span>
          </button>
          <button class="link-row" type="button" data-action="nav" data-page="myuploads">
            <span>我上传的物品</span><span class="arrow">›</span>
          </button>
          <button class="link-row" type="button" data-action="nav" data-page="qrposter">
            <span>社区推广码</span><span class="arrow">›</span>
          </button>
        </div>
        <div style="margin-top:18px;text-align:center;">
          <button class="demo-btn" type="button" data-action="reset">重置演示数据</button>
          <button class="demo-btn" type="button" data-action="logout" style="margin-top:10px;">退出登录</button>
        </div>
      </section>`;
  }

  /* ---------- 页面：我的兑换 ---------- */
  function renderExchanges() {
    const filters = ['全部', STATUS.PENDING, STATUS.DONE, STATUS.CANCELLED, STATUS.REFUNDED];
    const list = state.exchanges.filter(e => {
      if (ui.filter === '全部') return true;
      if (ui.filter === STATUS.REFUNDED) return e.refunded === true || e.status === STATUS.REFUNDED;
      return e.status === ui.filter;
    }).slice().reverse();

    return `
      <section class="page">
        <h2 class="section-title">兑换记录</h2>
        <div class="filter-row">
          ${filters.map(f => `<button class="filter-chip ${ui.filter === f ? 'active' : ''}" type="button" data-action="filter" data-filter="${f}">${f}</button>`).join('')}
        </div>
        ${list.length === 0
          ? `<div class="empty-box">
               <div class="empty-icon">${ICONS.exchange}</div>
               <div class="empty-title">暂无“${ui.filter}”的兑换记录</div>
               <div class="empty-sub"><button class="btn btn-soft" style="margin-top:16px;min-height:54px;font-size:19px;" type="button" data-action="tab" data-page="market">去商品集市看看</button></div>
             </div>`
          : list.map(e => `
              <div class="exchange-card">
                <div class="exchange-head">
                  <div class="exchange-thumb">${e.img ? `<img class="product-photo" src="${e.img}" alt="${esc(e.name)}" />` : (ART[e.art] || ART.bag)}</div>
                  <div class="exchange-title-box">
                    <div class="exchange-name">${esc(e.name)}</div>
                    <div class="exchange-points">${e.points} 积分 · ${pointsTag(e.pointsStatus)}</div>
                    <div style="margin-top:8px;">${statusTag(e.status)}</div>
                  </div>
                </div>
                <div class="exchange-info">
                  <div class="info-line"><span class="k">预约时间</span><span>${e.appointment}</span></div>
                  <div class="info-line"><span class="k">交接地点</span><span>${e.place}</span></div>
                  ${e.handoverTime ? `<div class="info-line"><span class="k">交接时间</span><span>${e.handoverTime}</span></div>` : ''}
                  ${e.refunded ? `<div class="info-line"><span class="k">积分说明</span><span style="color:var(--st-refund);font-weight:700;">预扣积分已退回</span></div>` : ''}
                </div>
                ${e.status === STATUS.PENDING ? `
                  <div class="demo-actions">
                    <div class="demo-label">演示操作（模拟社区工作人员）</div>
                    <button class="demo-btn" type="button" data-action="complete" data-id="${e.id}">确认交接完成</button>
                    <button class="demo-btn" type="button" data-action="cancel" data-id="${e.id}">取消申请，退回积分</button>
                  </div>` : ''}
                ${e.status === STATUS.DONE ? `
                  <div class="exchange-actions">
                    <button class="btn btn-outline" type="button" data-action="view-handover" data-id="${e.id}">查看交接完成详情</button>
                  </div>` : ''}
              </div>`).join('')}
      </section>`;
  }

  /* ---------- 页面：人工咨询 ---------- */
  function renderConsult() {
    return `
      <section class="page">
        <div class="scope-note" style="margin-bottom:20px;">
          咨询范围仅包括：小程序使用、积分规则、兑换流程、交接问题。<strong>不处理网购售后。</strong>
        </div>

        <h2 class="section-title">常见问题</h2>
        <div class="consult-block">
          ${FAQ.map(f => `
            <div class="faq-item">
              <div class="faq-q"><span class="q-mark">问：</span><span>${f.q}</span></div>
              <div class="faq-a"><strong>答：</strong>${f.a}</div>
            </div>`).join('')}
        </div>

        <h2 class="section-title">联系社区工作人员</h2>
        <div class="card consult-block">
          <div class="staff-row">
            <div class="staff-avatar">${ICONS.staff}</div>
            <div>
              <div class="staff-name">${CONFIG.staffName}</div>
              <div class="staff-meta">${CONFIG.staffDuty}</div>
              <div class="staff-meta">值班：${CONFIG.staffTime}</div>
              <div class="staff-meta">地点：${CONFIG.place}</div>
            </div>
          </div>
        </div>

        <h2 class="section-title">拨打服务电话</h2>
        <a class="btn btn-primary" href="tel:${CONFIG.servicePhone}" style="text-decoration:none;margin-bottom:22px;">
          ${ICONS.phone} <span style="margin-left:10px;">拨打 ${CONFIG.servicePhone}</span>
        </a>

        <h2 class="section-title">在线留言</h2>
        <div class="card">
          <label class="input-label" for="msg-input">请写下您的问题</label>
          <textarea class="textarea" id="msg-input" placeholder="例如：我什么时候可以来领取保温杯？"></textarea>
          <div style="margin-top:14px;">
            <button class="btn btn-primary" type="button" data-action="send-message">提交留言</button>
          </div>
          <p class="tiny-note" style="margin-top:12px;">留言仅用于“售护”使用咨询，工作人员会在值班时间回复。</p>
        </div>
      </section>`;
  }

  /* ---------- 页面：社区推广码 ---------- */
  function renderQrPoster() {
    return `
      <section class="page">
        <h2 class="section-title">社区推广码</h2>
        <p class="tiny-note" style="margin:-6px 0 16px;">把二维码张贴在社区公告栏，或发给家人扫码打开「售护」。</p>
        <div class="qr-poster-wrap">
          <img class="qr-poster-img" src="assets/qrcode-poster.png" alt="售护社区推广二维码海报" />
        </div>
        <div class="qr-poster-tip">
          <strong>使用说明</strong>
          <p>推广码图片在 <code>assets/qrcode-poster.png</code>（可打印张贴）与 <code>assets/qrcode.png</code>（纯二维码）。正式部署后请替换二维码指向的网址，重新运行 <code>tools/generate-qr.js</code> 生成。</p>
        </div>
      </section>`;
  }

  /* ---------- 页面：上传物品到集市 ---------- */
  function renderUpload() {
    const preview = ui.uploadImage
      ? `<img class="upload-preview-img" src="${ui.uploadImage}" alt="待上传物品照片" />`
      : `<div class="upload-preview-empty">${ICONS.plus}<span>请选择物品照片</span></div>`;
    return `
      <section class="page">
        <h2 class="section-title">上传物品到集市</h2>
        <p class="tiny-note" style="margin:-6px 0 16px;">把闲置物品上传到集市，邻里可用积分兑换。上传后所有用户都能看到。</p>

        <div class="card">
          <label class="input-label">物品照片</label>
          <div class="upload-preview" id="upload-preview">${preview}</div>
          <input class="upload-file" id="upload-file" type="file" accept="image/*" />
          <p class="tiny-note" style="margin:8px 0 18px;">点击上方选择照片，拍照或从相册选取均可</p>

          <label class="input-label" for="up-name">物品名称</label>
          <input class="login-input" id="up-name" type="text" maxlength="16" placeholder="例如：手工布包" />

          <label class="input-label" for="up-points">所需积分</label>
          <input class="login-input" id="up-points" type="tel" inputmode="numeric" maxlength="3" placeholder="请输入积分，例如 10" />

          <label class="input-label" for="up-note">物品说明（选填）</label>
          <input class="login-input" id="up-note" type="text" maxlength="40" placeholder="简单介绍物品，例如：九成新、干净" />

          <button class="btn btn-primary" style="margin-top:8px;" type="button" data-action="submit-upload">上传到集市</button>
          <button class="btn btn-outline" type="button" data-action="upload-mine">查看我上传的物品</button>
        </div>
        <p class="login-demo-note">${window.CloudStore && CloudStore.isReady() ? '云端模式：物品同步到云端，所有人的手机都能看到并兑换' : '本地演示版：物品保存在本机共享商品池，同一设备切换账号均可查看'}</p>
      </section>`;
  }

  /* ---------- 页面：我上传的物品 ---------- */
  function renderMyUploads() {
    const uploads = readUploads().filter(u => u.uploaderPhone === ui.currentPhone).slice().reverse();
    return `
      <section class="page">
        <h2 class="section-title">我上传的物品</h2>
        ${uploads.length === 0
          ? `<div class="empty-box"><div class="empty-title">您还没有上传物品</div><div class="empty-sub"><button class="btn btn-soft" style="margin-top:16px;min-height:54px;font-size:19px;" type="button" data-action="nav" data-page="upload">去上传物品</button></div></div>`
          : uploads.map(u => `
              <div class="exchange-card">
                <div class="exchange-head">
                  <div class="exchange-thumb">${productArt(u)}</div>
                  <div class="exchange-title-box">
                    <div class="exchange-name">${esc(u.name)}</div>
                    <div class="exchange-points">${u.points} 积分 · 库存 ${u.stock} 件</div>
                    <div class="tiny-note" style="margin-top:4px;">上传于 ${esc(u.createdAt)}</div>
                  </div>
                </div>
              </div>`).join('')}
        <button class="btn btn-outline" style="margin-top:16px;" type="button" data-action="nav" data-page="upload">继续上传物品</button>
      </section>`;
  }

  /* ---------- 页面：申请成功 ---------- */
  function renderApplySuccess() {
    const e = ui.resultExchange;
    if (!e) return renderExchanges();
    return `
      <section class="page result-page">
        <div class="result-icon">${ICONS.check}</div>
        <div class="result-title">申请已提交</div>
        <div class="result-sub">请按预约时间前往交接地点领取</div>
        <div class="card result-card">
          <div class="result-row"><span class="k">商品名称</span><span class="v">${e.name}</span></div>
          <div class="result-row"><span class="k">所需积分</span><span class="v">${e.points} 积分</span></div>
          <div class="result-row"><span class="k">积分状态</span><span class="v result-highlight">已预扣</span></div>
          <div class="result-row"><span class="k">扣除说明</span><span class="v">交接完成后扣除</span></div>
          <div class="result-row"><span class="k">预约时间</span><span class="v">${e.appointment}</span></div>
          <div class="result-row"><span class="k">交接地点</span><span class="v">${e.place}</span></div>
        </div>
        <button class="btn btn-primary" type="button" data-action="tab" data-page="exchanges">查看我的兑换</button>
      </section>`;
  }

  /* ---------- 页面：交接完成 ---------- */
  function renderHandoverDone() {
    const h = ui.resultExchange;
    if (!h) return renderExchanges();
    return `
      <section class="page result-page">
        <div class="result-icon">${ICONS.check}</div>
        <div class="result-title">交接完成</div>
        <div class="result-sub">物品已交给您，积分正式扣除</div>
        <div class="card result-card">
          <div class="result-row"><span class="k">商品名称</span><span class="v">${h.name}</span></div>
          <div class="result-row"><span class="k">交接时间</span><span class="v">${h.time}</span></div>
          <div class="result-row"><span class="k">交接地点</span><span class="v">${h.place}</span></div>
          <div class="result-row"><span class="k">积分状态</span><span class="v result-done">已扣除 ${h.points} 积分</span></div>
        </div>
        <button class="btn btn-primary" type="button" data-action="tab" data-page="points">查看积分记录</button>
      </section>`;
  }

  /* ---------- 登录 / 注册 / 退出 ---------- */
  function loginSuccess(msg) {
    ui.loggedIn = true;
    ui.loginMode = 'onekey';
    ui.stack = [];
    ui.page = 'home';
    toast(msg || `登录成功，欢迎回来，${state.user.name}`);
    render();
    pagesEl.scrollTop = 0;
  }

  function enterAccount(acc, msg) {
    ui.currentPhone = acc.phone;
    loadAccountState(acc);
    writeSession(acc.phone);
    loginSuccess(msg);
  }

  // 一键登录：进入演示账号陈奶奶
  function onekeyLogin() {
    const accounts = ensureDemoAccount(readAccounts());
    const demo = accounts.find(a => a.phone === DEMO_PHONE);
    enterAccount(demo, `登录成功，欢迎回来，${demo.name}`);
  }

  // 手机号 + 密码登录
  function doLogin() {
    const phone = ($('login-phone') && $('login-phone').value || '').trim();
    const pwd = ($('login-pwd') && $('login-pwd').value || '');
    if (!/^1\d{10}$/.test(phone)) {
      toast('请输入正确的11位手机号', 'warn');
      return;
    }
    if (!pwd) {
      toast('请输入密码', 'warn');
      return;
    }
    const accounts = ensureDemoAccount(readAccounts());
    const acc = accounts.find(a => a.phone === phone);
    if (!acc) {
      toast('该手机号还没有注册，请先注册', 'warn');
      return;
    }
    if (hashPwd(pwd, acc.salt) !== acc.pwdHash) {
      toast('密码不正确，请重新输入', 'warn');
      return;
    }
    enterAccount(acc, `登录成功，欢迎回来，${acc.name}`);
  }

  // 手机号注册新账号
  function doRegister() {
    const name = ($('reg-name') && $('reg-name').value || '').trim() || '社区用户';
    const phone = ($('reg-phone') && $('reg-phone').value || '').trim();
    const pwd = ($('reg-pwd') && $('reg-pwd').value || '');
    const pwd2 = ($('reg-pwd2') && $('reg-pwd2').value || '');
    if (!/^1\d{10}$/.test(phone)) {
      toast('请输入正确的11位手机号', 'warn');
      return;
    }
    if (pwd.length < 6) {
      toast('密码至少6位，请重新设置', 'warn');
      return;
    }
    if (pwd !== pwd2) {
      toast('两次输入的密码不一致', 'warn');
      return;
    }
    const accounts = ensureDemoAccount(readAccounts());
    if (accounts.some(a => a.phone === phone)) {
      toast('该手机号已注册，请直接登录', 'warn');
      return;
    }
    const salt = Math.random().toString(36).slice(2, 10);
    const fresh = createInitialState();
    fresh.user.name = name;
    fresh.user.role = '社区用户';
    fresh.user.level = '新用户';
    const acc = {
      phone,
      name,
      role: '社区用户',
      level: '新用户',
      salt,
      pwdHash: hashPwd(pwd, salt),
      data: fresh
    };
    accounts.push(acc);
    writeAccounts(accounts);
    enterAccount(acc, `注册成功，欢迎您，${name}`);
  }

  function logout() {
    saveCurrentAccount();
    ui.loggedIn = false;
    ui.currentPhone = '';
    ui.loginMode = 'onekey';
    ui.stack = [];
    ui.page = 'login';
    writeSession('');
    toast('已退出登录');
    render();
    pagesEl.scrollTop = 0;
  }

  /* ---------- 主渲染 ---------- */
  function render() {
    renderChrome();
    const map = {
      login: renderLogin,
      home: renderHome,
      market: renderMarket,
      detail: renderDetail,
      points: renderPoints,
      exchanges: renderExchanges,
      consult: renderConsult,
      qrposter: renderQrPoster,
      upload: renderUpload,
      myuploads: renderMyUploads,
      applySuccess: renderApplySuccess,
      handoverDone: renderHandoverDone
    };
    pagesEl.innerHTML = (map[ui.page] || renderHome)();
  }

  /* ---------- 确认弹窗 ---------- */
  function openConfirm(productId, keepSlot) {
    const p = findProduct(productId);
    if (!p) return;
    const pts = calcPoints(state);
    if (pts.available < p.points) {
      toast('积分不足，可通过参与社区活动或闲置转赠获得积分', 'warn');
      return;
    }
    if (!keepSlot) ui.modalSlot = CONFIG.appointmentSlots[0];
    ui.modalProductId = productId;
    modalRoot.hidden = false;
    modalRoot.innerHTML = `
      <div class="modal-box" role="dialog" aria-modal="true" aria-label="确认兑换申请">
        <div class="modal-title">确认兑换申请</div>
        <div class="modal-row"><span class="k">商品名称</span><span class="v">${esc(p.name)}</span></div>
        <div class="modal-row"><span class="k">所需积分</span><span class="v">${p.points} 积分</span></div>
        <div class="modal-row"><span class="k">交接地点</span><span class="v">${CONFIG.place}</span></div>
        <div style="padding-top:14px;">
          <span class="input-label">请选择预约时间</span>
          ${CONFIG.appointmentSlots.map(s =>
            `<button class="filter-chip ${s === ui.modalSlot ? 'active' : ''}" style="display:block;width:100%;text-align:center;margin-bottom:10px;border-radius:12px;" type="button" data-action="pick-slot" data-slot="${s}">${s}</button>`
          ).join('')}
        </div>
        <div class="modal-tip">提交后 ${p.points} 积分将「已预扣」，交接完成后才正式扣除。</div>
        <div class="modal-actions">
          <button class="btn btn-outline" type="button" data-action="close-modal">再想想</button>
          <button class="btn btn-primary" type="button" data-action="confirm-apply" data-id="${p.id}">确认申请</button>
        </div>
      </div>`;
  }

  function closeModal() {
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
  }

  // 图片压缩为 600×600 正方形 JPEG（控制体积，避免超出 localStorage 配额）
  function compressImage(file, cb) {
    const reader = new FileReader();
    reader.onload = function (e) {
      const img = new Image();
      img.onload = function () {
        const size = 600;
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFDF8';
        ctx.fillRect(0, 0, size, size);
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2, sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        cb(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { cb(''); };
      img.src = e.target.result;
    };
    reader.onerror = function () { cb(''); };
    reader.readAsDataURL(file);
  }

  function handleUploadFile(input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    compressImage(file, function (dataUrl) {
      if (!dataUrl) { toast('读取照片失败，请重新选择', 'warn'); return; }
      ui.uploadImage = dataUrl;
      const box = $('upload-preview');
      if (box) box.innerHTML = `<img class="upload-preview-img" src="${dataUrl}" alt="待上传物品照片" />`;
    });
  }

  function submitUpload() {
    const name = ($('up-name') && $('up-name').value || '').trim();
    const points = parseInt(($('up-points') && $('up-points').value || ''), 10);
    const note = ($('up-note') && $('up-note').value || '').trim() || '社区邻里上传物品';
    if (!ui.uploadImage) { toast('请先选择物品照片', 'warn'); return; }
    if (!name) { toast('请填写物品名称', 'warn'); return; }
    if (!points || points < 1 || points > 999) { toast('请填写1到999之间的积分', 'warn'); return; }
    const uploads = readUploads();
    uploads.push({
      id: 'u' + Date.now(),
      name,
      points,
      note,
      img: ui.uploadImage,
      stock: 1,
      uploader: state.user.name,
      uploaderPhone: ui.currentPhone,
      createdAt: nowText()
    });
    writeUploads(uploads);
    ui.uploadImage = '';
    toast('上传成功，物品已加入商品集市');
    go('market');
  }

  // 库存增减：预置商品改当前账号 state，上传商品改共享池
  function changeStock(productId, delta) {
    const p = state.products.find(x => x.id === productId);
    if (p) { p.stock += delta; return; }
    const uploads = readUploads();
    const up = uploads.find(x => x.id === productId);
    if (up) { up.stock += delta; writeUploads(uploads); }
  }

  /* ---------- 业务动作 ---------- */
  function submitExchange(productId) {
    const p = findProduct(productId);
    if (!p) return;
    const pts = calcPoints(state);
    if (pts.available < p.points || p.stock <= 0) {
      toast('积分不足或物品已兑完，无法申请', 'warn');
      closeModal();
      return;
    }
    const recId = 'r' + Date.now();
    const exchange = {
      id: 'e' + Date.now(),
      productId: p.id,
      name: p.name,
      points: p.points,
      art: p.art,
      img: p.img || '',
      appointment: ui.modalSlot,
      place: CONFIG.place,
      status: STATUS.PENDING,
      pointsStatus: '已预扣',
      recordId: recId,
      createdAt: nowText(),
      handoverTime: null,
      refunded: false
    };
    state.exchanges.push(exchange);
    state.pointRecords.push({
      id: recId,
      kind: 'deduct',
      title: `兑换${p.name}`,
      amount: -p.points,
      status: '已预扣',
      date: nowText()
    });
    changeStock(p.id, -1);
    saveCurrentAccount();
    closeModal();
    toast('申请已提交，所需积分已预扣');
    go('applySuccess', { resultExchange: exchange });
  }

  function completeHandover(exchangeId) {
    const e = state.exchanges.find(x => x.id === exchangeId);
    if (!e || e.status !== STATUS.PENDING) return;
    const time = nowText();
    e.status = STATUS.DONE;
    e.pointsStatus = '已扣除';
    e.handoverTime = time;
    const rec = state.pointRecords.find(r => r.id === e.recordId);
    if (rec) rec.status = '已扣除';
    const handover = {
      id: 'h' + Date.now(),
      exchangeId: e.id,
      name: e.name,
      points: e.points,
      time,
      place: e.place,
      operator: CONFIG.staffName
    };
    state.handovers.push(handover);
    saveCurrentAccount();
    toast('交接完成，积分已正式扣除');
    go('handoverDone', { resultExchange: handover });
  }

  function cancelExchange(exchangeId) {
    const e = state.exchanges.find(x => x.id === exchangeId);
    if (!e || e.status !== STATUS.PENDING) return;
    e.status = STATUS.CANCELLED;
    e.pointsStatus = '积分已退回';
    e.refunded = true;
    const rec = state.pointRecords.find(r => r.id === e.recordId);
    if (rec) rec.status = '已退回';
    state.pointRecords.push({
      id: 'rf' + Date.now(),
      kind: 'refund',
      title: `兑换${e.name}取消，积分退回`,
      amount: e.points,
      status: '已退回',
      date: nowText()
    });
    changeStock(e.productId, 1);
    saveCurrentAccount();
    toast('申请已取消，预扣积分已退回');
    render();
  }

  function sendMessage() {
    const input = $('msg-input');
    const text = (input && input.value || '').trim();
    if (!text) {
      toast('请先写下您想咨询的问题', 'warn');
      return;
    }
    state.messages.push({ id: 'm' + Date.now(), text, date: nowText() });
    saveCurrentAccount();
    input.value = '';
    toast('留言已提交，工作人员会尽快回复');
  }

  /* ---------- 事件委托 ---------- */
  function handleAction(action, data) {
    switch (action) {
      case 'onekey-login':
        onekeyLogin();
        break;
      case 'show-register':
        ui.loginMode = 'register';
        render();
        break;
      case 'show-login':
        ui.loginMode = 'login';
        render();
        break;
      case 'back-onekey':
        ui.loginMode = 'onekey';
        render();
        break;
      case 'do-register':
        doRegister();
        break;
      case 'do-login':
        doLogin();
        break;
      case 'submit-upload':
        submitUpload();
        break;
      case 'upload-mine':
        go('myuploads');
        break;
      case 'logout':
        logout();
        break;
      case 'tab':
        go(data.page);
        break;
      case 'nav':
        go(data.page);
        break;
      case 'detail':
        go('detail', { productId: data.id });
        break;
      case 'open-confirm':
        openConfirm(data.id);
        break;
      case 'pick-slot':
        ui.modalSlot = data.slot;
        openConfirm(ui.modalProductId, true);
        break;
      case 'close-modal':
        closeModal();
        break;
      case 'confirm-apply':
        submitExchange(data.id);
        break;
      case 'filter':
        ui.filter = data.filter;
        render();
        break;
      case 'complete':
        completeHandover(data.id);
        break;
      case 'cancel':
        cancelExchange(data.id);
        break;
      case 'view-handover': {
        const e = state.exchanges.find(x => x.id === data.id);
        const h = state.handovers.find(x => x.exchangeId === data.id);
        if (e && h) go('handoverDone', { resultExchange: { name: e.name, time: h.time, place: h.place, points: h.points } });
        break;
      }
      case 'send-message':
        sendMessage();
        break;
      case 'reset':
        state = createInitialState();
        if (ui.currentPhone) {
          const acc = readAccounts().find(a => a.phone === ui.currentPhone);
          if (acc) state.user.name = acc.name;
        }
        saveCurrentAccount();
        ui.filter = '全部';
        toast('演示数据已重置');
        render();
        break;
    }
  }

  pagesEl.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    handleAction(el.dataset.action, el.dataset);
  });
  modalRoot.addEventListener('click', e => {
    if (e.target === modalRoot) { closeModal(); return; }
    const el = e.target.closest('[data-action]');
    if (!el) return;
    handleAction(el.dataset.action, el.dataset);
  });
  tabbarEl.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    handleAction(el.dataset.action, el.dataset);
  });
  topbarBackEl.addEventListener('click', back);
  topbarRightEl.addEventListener('click', () => { if (ui.page === 'home') go('market'); });
  pagesEl.addEventListener('change', e => {
    if (e.target && e.target.id === 'upload-file') handleUploadFile(e.target);
  });

  // 启动：先尝试云端同步（跨设备互通），再恢复会话并渲染
  async function boot() {
    let cloudOk = false;
    if (window.CloudStore) cloudOk = await CloudStore.init();
    if (cloudOk) {
      // 云端为权威数据源，覆盖本地；再把含演示账号的账号库与上传池推回云端
      const cAccounts = await CloudStore.load('accounts');
      const cUploads = await CloudStore.load('uploads');
      if (Array.isArray(cAccounts)) {
        try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(cAccounts)); } catch (e) {}
      }
      if (Array.isArray(cUploads)) {
        try { localStorage.setItem(UPLOADS_KEY, JSON.stringify(cUploads)); } catch (e) {}
      }
      ensureDemoAccount(readAccounts());
      CloudStore.save('accounts', readAccounts());
      if (!Array.isArray(cUploads)) CloudStore.save('uploads', readUploads());
    }

    const accounts = ensureDemoAccount(readAccounts());
    const sessionPhone = readSession();
    const sessionAcc = accounts.find(a => a.phone === sessionPhone);
    if (sessionAcc) {
      ui.currentPhone = sessionAcc.phone;
      ui.loggedIn = true;
      loadAccountState(sessionAcc);
      ui.page = 'home';
    }
    render();
  }
  boot();
})();
