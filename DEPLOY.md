# 售护 · 部署到 GitHub Pages

> **已部署上线（2026-12-29）**：仓库 `https://github.com/123456xsggd/yinling-market` 已创建并推送 `main` 分支，Pages 构建状态 `built`，线上地址 `https://123456xsggd.github.io/yinling-market/` 已验证可访问（HTTP 200）。二维码指向该地址，扫码即可打开「售护」。

本项目为纯静态文件，无需构建，可直接部署。二维码已指向 `https://123456xsggd.github.io/yinling-market/`。

## 后续更新代码

```bash
cd 路径/到/yinling-market
git add . && git commit -m "更新" && git push
```

推送后 Pages 自动重新构建（通常 1–2 分钟）。

## 一、前提条件

- GitHub 账号：`123456xsggd`
- 本地已安装 Git（已确认 git 2.54.0）
- 仓库名约定为 `yinling-market`（若用其他名字，见第四节）

## 二、创建仓库并推送

在 `yinling-market` 目录打开终端，执行：

```bash
cd 路径/到/yinling-market

# 初始化并提交
git init
git add .
git commit -m "售护：适老化社区积分兑换小程序"

# 关联远程仓库（先在 GitHub 网页新建名为 yinling-market 的空仓库，不要勾选 README）
git remote add origin https://github.com/123456xsggd/yinling-market.git
git branch -M main
git push -u origin main
```

> 首次推送会要求输入 GitHub 用户名与 Personal Access Token（不是登录密码）。Token 在 GitHub → Settings → Developer settings → Personal access tokens 生成，勾选 `repo` 权限。

## 三、开启 GitHub Pages

1. 打开 `https://github.com/123456xsggd/yinling-market` → **Settings** → **Pages**
2. Build and deployment：
   - Source 选 **Deploy from a branch**
   - Branch 选 **main**，目录选 **/ (root)**
3. 点 **Save**，等待 1–2 分钟。

部署完成后访问 `https://123456xsggd.github.io/yinling-market/` 应能看到「售护」登录页。

## 四、若仓库名不是 yinling-market

GitHub Pages 项目站地址规则为 `https://123456xsggd.github.io/<仓库名>/`。把仓库名代入重新生成二维码：

```bash
node tools/generate-qr.js https://123456xsggd.github.io/<你的仓库名>/
```

（需在项目内安装 `qrcode` 与 `@resvg/resvg-js` 依赖；或让我代为重新生成。）

## 五、为什么之前显示网络错误

二维码本身能正常识别，但它编码的 `https://yinling.example.com/market` 是示例占位域名，没有对应服务器，手机打开就会报「网络错误」。换成上面真实的 Pages 地址并部署后，扫码即可正常打开「售护」。

## 六、后续更新

每次改完代码，重新推送即可自动更新线上页面：

```bash
git add . && git commit -m "更新" && git push
```
