# MetroFS · 佛山地铁 3 号线模拟乘车

[在线乘车](https://pandaou.cn/metro-fs/) · [下载离线版](https://github.com/PandaOu233/MetroFS/releases) · [反馈问题](https://github.com/PandaOu233/MetroFS/issues)

**顺德学院 → 佛山大学**　｜　37 座模拟车站　｜　6 节编组　｜　全程约 51 分钟

从顺德学院站的站台出发，等列车停稳，点击上车。你可以坐在车厢里看乘客上下车，站在车门旁看窗外的高架路，也可以切到驾驶室，看列车驶入下一站。

![MetroFS 车厢视角，乘客、蓝色座椅与窗外的高架站台](./preview.webp)

MetroFS 是一款用 Three.js 制作的 3D 乘车模拟器。列车自动行驶，你可以自由环视、切换视角，或在全线图上直接选择想去的车站。车内屏幕、开门方向和报站字幕会随行程更新。车厢人流可以设为关闭、适中或拥挤。

## 选择一种方式上车

| 版本 | 怎么打开 | 声音 |
| --- | --- | --- |
| [网页版](https://pandaou.cn/metro-fs/) | 手机或电脑浏览器直接访问 | 普通话、粤语、英语报站和列车音效 |
| Windows 离线版 | 在 [Releases](https://github.com/PandaOu233/MetroFS/releases) 的 Assets 中选择 `MetroFS-Personal.exe`，双击运行 | 三语报站、字幕和列车音效 |
| 单文件离线版 | 下载 `MetroFS-Personal.html`，用现代浏览器打开 | 三语报站、字幕和列车音效 |

离线版无需安装，也无需连接服务器。Windows 启动器会解压内嵌网页并调用默认浏览器。若 Releases 中还没有构建好的文件，可以按下方步骤从源码运行。

网页版首次启动会下载完整行程，校验完成后才能进入。再次打开时，网页会复用同一浏览器保存的文件，只补齐缺失、损坏或已更新的部分。切换浏览器、使用无痕模式或清除网站数据后，可能需要重新下载。若网页暂停新下载，本机资源完整的访客仍可进入。

手机建议横屏并佩戴耳机。打开后如无声音，请关闭手机的静音模式。

## 操作

| 操作 | 手机或鼠标 | 键盘 |
| --- | --- | --- |
| 环视与复位 | 拖动环视，双击复位 | — |
| 切换视角 | 点击视角按钮 | `1` 车厢、`2` 车门、`3` 驾驶室、`4` 贯通道 |
| 跳到指定车站 | 点击底部站点或全线图中的站名 | `M` 打开全线图 |
| 暂停与继续 | 点击暂停或继续 | 空格 |

## 从源码运行

使用支持 WebGL 2 和 Web Audio 的浏览器。下载或克隆项目后，在包含 `index.html` 的目录中运行以下命令，需要 Python 3.10 或更高版本。

~~~sh
python -m http.server 8137 --bind 127.0.0.1
~~~

打开 [http://127.0.0.1:8137/](http://127.0.0.1:8137/)。源码由多个 ES 模块组成，请通过本地服务器访问。源码包已附带全线 37 段报站录音，无需单独下载。

修改脚本、站点数据或预览图后，重新生成含 SHA-256 校验值的资源清单。

~~~sh
python tools/build_manifest.py
~~~

脚本会检查 `audio/01.m4a` 至 `audio/37.m4a` 是否齐全。替换录音时，请核对时长与 `stations.json` 中的字幕时间轴。若只需字幕和列车音效，生成清单时添加 `--subtitles-only`。

## 构建离线版

安装 Python、Node.js 和 npm。在 Windows PowerShell 中执行以下命令。下方命令生成含 37 段报站录音的 EXE 和 HTML，输出到 `dist/`。

~~~powershell
npm install --no-save --package-lock=false esbuild@0.25.0
$esbuild = (Get-ChildItem node_modules/@esbuild/win32-*/esbuild.exe | Select-Object -First 1).FullName
python tools/build_offline.py --esbuild "$esbuild" --audio ./audio
~~~

- 只需要 HTML 时，添加 `--html-only`。构建 EXE 需要 Windows 和 .NET Framework 4.x。
- 移除 `--audio ./audio`，可生成只含字幕和列车音效的 `MetroFS-Subtitles` 版本。
- 修改道路或车流后，可使用 Node.js 22.7+ 运行 `node tools/test-traffic.mjs`。

## 项目结构

| 文件 | 用途 |
| --- | --- |
| `index.html`、`manifest.json` | 入口页、资源校验与本机缓存 |
| `stations.json` | 车站、开门方向与报站时间轴 |
| `js/app.js` | 行程、视角、全线图和交互 |
| `js/build.js`、`js/tex.js` | 车站、列车、沿线建筑与贴图 |
| `js/crowd.js`、`js/traffic.js` | 乘客与道路车流 |
| `js/sound.js` | 列车音效与报站播放 |
| `tools/`、`desktop/` | 资源清单、离线包与 Windows 启动器 |

## 反馈与许可

发现问题时，欢迎在 [Issues](https://github.com/PandaOu233/MetroFS/issues) 留下设备、浏览器版本、所在车站、视角和复现步骤。涉及车流或模型显示的问题，附上截图会更方便定位。

本项目由 **PandaOu** 制作，是个人爱好者作品，与佛山市地铁集团有限公司及其他轨道交通运营单位无关联。站点信息、行驶时间和场景均用于模拟体验，实际出行请以官方发布的信息为准。

原创代码采用 [MIT 许可证](./LICENSE)。Three.js r170 遵循其[原始许可证](./lib/three.LICENSE.txt)。报站录音已获授权用于本项目。报站录音、第三方标识及来自第三方的字幕内容归各自权利人所有，不在本项目 MIT 授权范围内。
