# 🐦 MynaChat：「开箱即用」的 AI 助手 Web UI

> ✨ **MynaChat** 是一个本地运行的网页版 AI 助手：**流式输出**、**多轮记忆**、**联网搜索**、**读网页**、**看图**、**读 PDF**、**计算器**、**收藏夹**……后端只用 Python 标准库，前端零框架。

> 🐦 **关于名字**：**myna** 是「八哥」——会学人说话的小鸟，和聊天助手天然契合：短、好记、有画面感。  
> 于是就有了 **MynaChat**：一只住在你电脑里、会聊天也会干活的小八哥。

---

## 🌟 缘起：我只想要一个「能干活」的聊天框

市面上的 AI 聊天工具很多，但真正做一个小项目时，总会遇到这些烦恼：😮‍💨

- 🔌 想换模型，得改一堆代码；
- 🧠 多轮对话要自己维护上下文；
- 🌐 想让模型「联网查一下」，还得自己写搜索；
- 📄 想让它读附件 / 看截图，又要接多模态；
- 🧱 想部署，却被 Web 框架和前端工程劝退。

于是我干脆用 **Python 标准库 + LangGraph** 写了一个「一站式」的本地 AI 助手，把上面这些都塞进一个页面里。👇

---

## 🎯 功能一览：小小聊天框，五脏俱全

### 💬 对话体验
| 能力 | 说明 |
| --- | --- |
| 🚀 流式输出 | SSE 逐 token 推送，边生成边看 |
| 🧠 多轮记忆 | LangGraph Checkpointer + SQLite，重启不丢 |
| 🔁 模型切换 | 顶栏下拉，随时换模型 |
| ✋ 停止生成 | 随时中断，保留已生成内容 |
| 🔄 任意轮重生成 | 不只最后一轮，历史回答也能重答 |
| ✏️ 编辑提问重发 | 改完问题直接重新回答 |
| 🎭 角色化回答 | 系统提示词塑造「小助」的人设 |

### 🗂️ 会话管理
| 能力 | 说明 |
| --- | --- |
| 🆕 新建 / 删除 / 隐藏 | 左侧列表一键操作 |
| ✏️ 手动重命名 | 不再只是自动标题 |
| 📌 置顶 | 重要对话永远在最上面 |
| 🔍 全文搜索 | 标题 + 聊天内容一起搜 |
| 🗃️ 分类管理 | 新建 / 重命名 / 删除 / 移动 |
| 📤 导出 Markdown | 一键导出，方便整理 |
| 🧹 清空全部 | 带二次确认，干净利落 |

### 📎 输入与多模态
- 🖼️ **图片输入**：粘贴 / 上传截图，多模态模型直接看图
- 📄 **附件解析**：文本、代码、PDF、DOCX 都能读
- 🎤 **语音输入**：浏览器语音识别，说句话就能问
- 💾 **草稿保存**：每个会话未发送的内容自动保存
- 🌐 **联网开关**：一键开启搜索，模型按需调用

### 🛠️ 工具箱：让 AI 真的「动手」
| 工具 | 作用 |
| --- | --- |
| 🌤️ `get_weather` | 今明后三天天气 |
| 🔎 `web_search` | 联网搜索（Bing / 360 / 搜狗回退） |
| 📖 `fetch_url` | 抓取网页正文并阅读 |
| 🧮 `calculator` | 安全表达式求值，拒绝口算错误 |
| 🐍 `run_python` | 本地执行 Python（默认关闭，谨慎开启） |

> 🧰 顶栏的工具面板可以**逐项开关**，还能展开查看每次调用的**参数与结果**。

### 🎨 富文本与体验
- 📝 Markdown：表格、列表、任务列表、引用、代码块
- 🧮 LaTeX 公式（KaTeX）
- 🧜 Mermaid 流程图
- 🎨 代码语法高亮 + 行号 + 一键复制
- ⭐ 收藏夹、👍 点赞、👎 点踩、📋 复制、🔊 朗读、📤 分享
- 🌈 六种主题：深色 / 白色 / 米色 / 薄荷 / 海蓝 / 跟随系统
- ⌨️ 快捷键：`Ctrl/Cmd + K` 搜索、`Ctrl/Cmd + Shift + O` 新建、`Esc` 停止

---

## 🏗️ 架构：简单到有点「朴素」

```mermaid
flowchart LR
    A[🌐 浏览器\n原生 JS] -->|SSE / JSON| B[🐍 ThreadingHTTPServer\nserver.py]
    B --> C[🦜 LangGraph Agent]
    C --> D[(🗄️ SQLite\nCheckpointer)]
    C --> E[🛠️ 工具集\n天气/搜索/网页/计算/Python]
    C --> F[🔌 OpenAI 兼容模型]
    B --> G[📁 data/\n会话元数据 · 反馈]
```

### 🧱 技术栈
- 🐍 **后端**：Python 标准库 `ThreadingHTTPServer`（不需要 Flask / FastAPI）
- 🦜 **智能体**：LangChain + LangGraph（`create_agent` + Checkpointer）
- 🗄️ **持久化**：SQLite（会话状态） + JSON（会话目录 / 分类 / 反馈）
- 🎨 **前端**：原生 HTML / CSS / JavaScript（零构建）
- 🔌 **模型**：任意 OpenAI 兼容接口

---

## 🚀 快速开始：三条命令跑起来

```bash
# 1. 准备依赖
pip install -r src/chat_ui/requirements.txt

# 2. 复制配置模板并填写
cp src/chat_ui/.env.example src/chat_ui/.env

# 3. 启动
python src/chat_ui/server.py
```

打开 👉 <http://127.0.0.1:8070>

Windows 用户也可以直接双击 `run_chat.bat`，Linux / macOS 用 `run_chat.sh`。🪄

---

## ⚙️ 配置：一个 `.env` 搞定

```dotenv
# 对话模型（OpenAI 兼容）
LLM_PROVIDER=openai
LLM_MODEL=gpt-4o-mini
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=            # 填写你自己的 Key
LLM_TEMPERATURE=0.7

# 可切换模型列表（可选）
# LLM_MODELS=gpt-4o-mini,gpt-4o

# 多模态模型（可选）
# LLM_VISION_MODELS=
```

> 🔐 配置优先级：**操作系统环境变量 > `src/chat_ui/.env` > 项目根目录 `.env`**。  
> 仓库里只保留 **`.env.example`**，真实密钥永远留在本地。

---

## 🧩 几个我觉得有意思的设计

### 1️⃣ 纯标准库的流式 Web 服务 🐍
没有引入 Web 框架，`ThreadingHTTPServer` + 手写 SSE。  
每个请求一个线程，`/api/chat/stream` 用 `text/event-stream` 逐块推送：

```text
data: {"type":"sid","sid":"..."}
data: {"type":"tool","name":"web_search"}
data: {"type":"token","text":"北"}
data: {"type":"sources","items":[...]}
data: {"type":"done","elapsed":3.2,"usage":{...}}
```

### 2️⃣ LangGraph 管记忆，SQLite 管持久化 🧠
用 `thread_id` 区分会话，Checkpointer 自动保存每一轮状态。  
新建、切换、重启，历史都还在。

### 3️⃣ 按会话分片加锁，能真正并行 🚦
最初一把全局锁会让所有会话排队；后来改成 **per-session RLock**，  
不同对话可以同时流式生成，互不阻塞。

### 4️⃣ 工具即插件，可开关 🧰
工具统一注册到 `TOOL_REGISTRY`，按「模型 + 工具集」缓存 Agent。  
前端勾选哪些工具，请求就带哪些工具，灵活又安全。

### 5️⃣ 长文不进「爆」上下文 📚
- 附件太大？按与问题的**词频相关度**挑片段（轻量 RAG）。
- 历史太长？自动**截断较早内容**并插入摘要提示。

### 6️⃣ 贴心的工程细节 🔧
- 🔐 可选访问令牌 + 按 IP 限流 + HTTPS
- ❤️ `/health` 健康检查
- 🪵 结构化 JSON 日志
- 🔄 侧栏 `↻` 运行时重载 `.env`
- 🐳 提供 Dockerfile 一键部署

---

## 🛡️ 安全与隐私：本地优先

- 🔒 默认只监听 `127.0.0.1`，数据留在本机
- 🙈 `.env`、`data/` 已加入 `.gitignore`，不会误提交
- 🔑 支持 `CHAT_AUTH_TOKEN` 访问令牌，局域网使用更安心
- 🚧 `run_python` 默认关闭，需手动开启（会执行本地代码，请谨慎）
- 🧹 一键清空会话、删除收藏、清理历史

---

## 🧪 测试与部署

```bash
# 单元测试（stdlib unittest）
python -m unittest discover -s src/chat_ui/tests -v

# Docker
docker build -f src/chat_ui/Dockerfile -t chat-ui .
docker run --rm -p 8070:8070 -v chat-ui-data:/app/src/chat_ui/data chat-ui
```

---

## 🗺️ Roadmap

- 🧠 基于 Embedding 的文档 RAG（当前是轻量词频检索）
- 🧾 上下文自动「模型摘要」而非简单截断
- 🌍 更完整的国际化
- 🔌 MCP 生态工具接入（已预留）
- 🖼️ 会话快照 / 分享页

---

## 💬 写在最后

这个项目的初衷很简单：**把「想法」和「可用的 AI 助手」之间的距离缩到最短**。  
没有复杂框架，没有前端构建，一个 `python server.py` 就能开始对话。

如果你也想拥有一个属于自己的、能联网、能看图、能读文件的 AI 工作台，  
不妨把它 clone 下来，改改提示词、加加工具，变成你自己的样子。🌱

> ⭐ 如果这个项目对你有帮助，欢迎点个 Star；也欢迎在评论区告诉我你想加什么功能～

---

<p align="center">
  <b>🤖 让 AI 助手，跑在你自己的电脑上 ✨</b><br/>
  <sub>Made with 🐍 Python · 🦜 LangChain · 🧠 LangGraph · ❤️</sub>
</p>
