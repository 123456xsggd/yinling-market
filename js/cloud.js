/* ============================================================
   售护 · 云端同步层（CloudBase Web SDK）
   - 未配置 envId / publishableKey：完全不加载 SDK，走本地共享版
   - 已配置：动态加载 CloudBase SDK，用 cloudbase.init + Publishable Key
     直连云数据库（无需登录态、无需后端密钥），读写集合 shouhu_kv。
   数据模型（单集合 KV，最后写入生效，适合社区演示）：
     { _id: 'accounts', value: <账号数组> }   含各账号积分/兑换/交接/留言
     { _id: 'uploads',  value: <共享上传商品池> }
   ============================================================ */
window.CloudStore = (function () {
  'use strict';
  const SDK_URL = 'https://static.cloudbase.net/cloudbase-js-sdk/3.11.4/cloudbase.full.js';
  const COLLECTION = 'shouhu_kv';
  let app = null;
  let db = null;
  let ready = false;

  function loadScript() {
    return new Promise((resolve, reject) => {
      if (window.cloudbase) return resolve();
      const s = document.createElement('script');
      s.src = SDK_URL;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('CloudBase SDK 加载失败'));
      document.head.appendChild(s);
    });
  }

  async function init() {
    const cfg = window.SH_CONFIG || {};
    if (!cfg.envId || !cfg.publishableKey) return false;
    try {
      await loadScript();
      app = window.cloudbase.init({
        env: cfg.envId,
        accessKey: cfg.publishableKey
      });
      db = app.database();
      ready = true;
      return true;
    } catch (e) {
      console.warn('[售护] 云端初始化失败，降级为本地模式：', e);
      ready = false;
      return false;
    }
  }

  async function load(key) {
    if (!ready) return null;
    try {
      const res = await db.collection(COLLECTION).doc(key).get();
      const doc = res && res.data;
      return doc && doc.value !== undefined ? doc.value : null;
    } catch (e) {
      console.warn('[售护] 云端读取失败：', key, e);
      return null;
    }
  }

  async function save(key, value) {
    if (!ready) return false;
    try {
      const col = db.collection(COLLECTION);
      // set 在文档不存在时创建，存在时整体替换
      await col.doc(key).set({ value, updatedAt: Date.now() });
      return true;
    } catch (e) {
      try {
        await col.doc(key).update({ value, updatedAt: Date.now() });
        return true;
      } catch (e2) {
        console.warn('[售护] 云端写入失败：', key, e2);
        return false;
      }
    }
  }

  return {
    init,
    load,
    save,
    isReady: () => ready
  };
})();
