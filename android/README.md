# DS-FC 打包

- 包名：`com.cetach.dsfc`
- 名称：`DS-FC`（`@string/app_name`）
- 版本：1.0 / versionCode 1
- minSdk 23，targetSdk 34
- 图标：用户提供的黑白双气泡 SVG → 各密度 PNG（48/72/96/144/192）+ 自适应图标
  （前景矢量 `ic_launcher_foreground`、单色 `ic_launcher_monochrome`、背景 `#000000`）
- 签名：`dsfc.keystore`（别名 dsfc，密码 dsfc123456）

## 构建

```bash
node tools/gen/icon.js      # 由 tools/gen/dsfc.svg 生成图标
node tools/build.js         # 产出 out/DS-FC.apk
```

构建脚本会依次做：资源编译（二进制 XML + resources.arsc）→ javac → d8 → zip → apksigner，
并跑四项自检（二进制 XML 解析、清单属性、资源路径存在性、签名）。
