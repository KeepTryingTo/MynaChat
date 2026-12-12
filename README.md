# 🐦 MynaChat · 流式多轮对话 AI 助手

<p align="center">
  🐍 Python 标准库后端 · 🦜 LangChain · 🧠 LangGraph · 💬 SSE 流式 · 🎨 零构建前端
</p>

<p align="center">
  <kbd>🚀 本地运行</kbd> · <kbd>🧠 多轮记忆</kbd> · <kbd>🛠️ 工具调用</kbd> · <kbd>🖼️ 多模态</kbd> · <kbd>🔍 联网搜索</kbd> · <kbd>📄 文档解析</kbd>
</p>

> ✨ **MynaChat** 是一个本地运行的网页版 AI 助手：**能聊天、能联网、能看图、能读文件、能算数**。  
> 打开页面即可直接对话，不需要注册、登录或验证码。🔓

> 🐦 **关于名字**：**myna** 是「八哥」——会学人说话的小鸟，和聊天助手天然契合：短、好记、有画面感。  
> 于是就有了 **MynaChat**：一只住在你电脑里、会聊天也会干活的小八哥。

---

## 🎁 亮点速览

| ✨ 能力 | 💡 说明 |
| --- | --- |
| ⚡ 流式输出 | SSE 逐 token 推送，边生成边看 |
| 🧠 多轮记忆 | LangGraph Checkpointer + SQLite，重启不丢 |
| 🛠️ 工具调用 | 天气 ☁️ / 搜索 🔎 / 读网页 📖 / 计算 🧮 / Python 🐍 可开关 |
| 🖼️ 多模态 | 粘贴或上传图片，多模态模型直接看图 |
| 📄 文档解析 | 文本 / 代码 / PDF / DOCX 一键读取 |
| 🎙️ 语音输入 | 浏览器语音识别，动嘴就能问 |
| 🎨 主题丰富 | 深色 / 白色 / 米色 / 薄荷 / 海蓝 / 跟随系统 |
| 🔐 本地优先 | 默认仅监听 `127.0.0.1`，数据留在本机 |

---

## 🚀 快速开始

### 🪟 Windows

```bat
src\chat_ui\run_chat.bat
```

### 🐧 Linux / 🍎 macOS

```bash
chmod +x src/chat_ui/run_chat.sh
src/chat_ui/run_chat.sh
```

### 🐍 或者直接运行

```bash
python src/chat_ui/server.py
```

> 🔎 启动脚本会自动在本机磁盘上查找 Anaconda / Miniconda（含 `envs\*`）并优先选择已装好依赖的解释器；  
> 如需指定，可设置环境变量 `CHAT_PYTHON` 指向某个 `python.exe` / `python`。

打开 👉 <http://127.0.0.1:8070>  
可用 `--port` 改端口、`--no-browser` 禁止自动打开浏览器。🛠️

---

## 🎯 功能清单

### 💬 对话体验
- 🗣️ **通用多轮对话**：闲聊、问答、写作、代码、学习样样都行
- ⚡ **流式输出**：SSE 逐 token 推送，前端实时渲染
- 🔁 **模型切换**：顶栏下拉切换（由 `LLM_MODELS` 配置）
- ✋ **停止生成**：随时中断，保留已生成内容
- 🔄 **任意轮重生成**：历史回答也能重新回答
- ✏️ **编辑提问重发**：改完问题直接重新生成
- 🎭 **角色化回答**：系统提示词塑造 MynaChat 的助手「小助」人设
- 🧮 **用量显示**：token 用量（网关返回时）或估算字数

### 🗂️ 会话管理
- 📋 **对话列表**：新建 / 切换 / 隐藏 / 删除
- ✏️ **手动重命名**：告别只能自动标题
- 📌 **置顶会话**：重要对话永远在最上面
- 🔍 **全文搜索**：标题 + 聊天内容一起搜
- 🗃️ **会话分类**：新建 / 重命名 / 删除 / 移动
- 📤 **导出 Markdown**：一键导出，方便整理
- 🧹 **清空全部**：带二次确认，干净利落

### 📎 输入与多模态
- 🖼️ **图片输入**：粘贴 / 上传截图（仅多模态模型）
- 📄 **附件上传**：文本、代码、PDF、DOCX，可点击或拖拽
- 🎙️ **语音输入**：浏览器语音识别（Chrome / Edge 支持较好）
- 💾 **草稿保存**：每个会话未发送内容自动保存
- 🌐 **联网开关**：一键开启搜索，模型按需调用

### 🛠️ 工具箱
| 🧰 工具 | 🎯 作用 |
| --- | --- |
| ☁️ `get_weather` | 查询今明后三天天气 |
| 🔎 `web_search` | 联网搜索（Bing，失败回退 360 / 搜狗） |
| 📖 `fetch_url` | 抓取网页正文并阅读 |
| 🧮 `calculator` | 精确计算数学表达式 |
| 🐍 `run_python` | 本地执行 Python（默认关闭，有风险） |

> 🧰 顶栏工具面板可**逐项开关**，还能展开查看每次调用的**参数与结果**；  
> 🔗 联网结果以**来源卡片**展示，点击即可跳转。

### 🎨 富文本与交互
- 📝 **Markdown**：表格、列表、任务列表、引用、代码块、行内代码、链接
- 🧮 **LaTeX 公式**（KaTeX）
- 🧜 **Mermaid 图**
- 🌈 **代码高亮 + 行号 + 一键复制**
- ⭐ **收藏夹**、👍 **点赞**、👎 **点踩**、📋 **复制**、🔊 **朗读**、📤 **分享**
- 🗒️ **回答操作栏**：转文档编辑、重新生成、删除
- ⌨️ **快捷键**：`Ctrl / Cmd + K` 聚焦搜索、`Ctrl / Cmd + Shift + O` 新建、`Esc` 停止
- 🎨 **六种主题**：深色 · 白色 · 米色 · 薄荷 · 海蓝 · 跟随系统

---

## 🖥️ 使用说明

- 🔁 **模型切换**：顶栏下拉框；标记为「多模态」的模型支持图片
- 🖼️ **图片粘贴**：在输入框直接 `Ctrl+V` 粘贴截图；非多模态模型会提示切换
- 📎 **附件**：点击 `📎` 或拖拽文件；支持 txt / md / csv / json / py / js / ts / html / css 等
- 📋 **复制**：消息右下角「复制」；代码块右上角「复制」
- 🫥 **隐藏列表**：顶栏 `☰` 或侧栏 `«`；移动端为抽屉式
- 🆕 **新建 / 删除对话**：左侧列表；移动端可从侧栏操作
- 🗃️ **会话分类**：点击「＋ 新建分类」创建；对话右侧 `⋯` 可移动到分类；分类右侧 `⋯` 可重命名或删除
- 📂 **文件夹式展开**：点击分类名称 / 文件夹图标展开或收起；自定义分类默认收起，未分类默认展开
- 💾 **展开状态**：分类的展开 / 收起状态保存在浏览器本地，刷新后保持
- 🗑️ **分类删除**：分类下的对话会自动移到「未分类」，不会删除对话

---

## ⚙️ 配置

请你在当前项目目录（`src/chat_ui/`，与 `server.py` 同级）**自己新建一个 `.env` 文件**，然后把下面的内容复制进去并按需填写  
（🔐 **不要把真实密钥提交到仓库**）：

```dotenv
# 🔌 OpenAI 兼容接口
LLM_PROVIDER=openai
LLM_MODEL=gpt-4o-mini
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=            # 👈 填写你自己的 API Key
LLM_TEMPERATURE=0.7

# 🧩 可切换的模型列表（逗号 / 空格分隔，可选）
# LLM_MODELS=gpt-4o-mini,gpt-4o

# 🖼️ 支持图片输入的多模态模型（可选，逗号分隔；填 * 表示全部）
# LLM_VISION_MODELS=
```

> 🔐 若使用需要额外鉴权的网关：可设置 `LLM_GATEWAY_HOST` / `LLM_JWT` / `LLM_API_VKEY` / `LLM_SESSION_FILE`。  
> 🪄 当 `LLM_API_KEY` 以 `vk-` 开头且本机存在登录态文件时，会自动附加 `JWT` 与 `x-api-vkey`，无需额外配置。

> 🧭 配置优先级：**操作系统环境变量 > 就近的 `.env`（从 `src/chat_ui` 逐层向上，直到磁盘根目录）**  
> 🪜 若当前 `.env` 中 `LLM_API_KEY` / `LLM_BASE_URL` 为空（或缺失），会自动逐层向上查找（父目录 → 项目根 → … → 磁盘根）；全部都没有时会提示需要配置这两项。  
> 🔄 修改后重启服务（或点侧栏 `↻` 重载）即可生效。  
> 🙈 `.env` 已被 `.gitignore` 忽略，不会被提交到仓库。

---

## 🧠 会话持久化与数据结构

对话历史保存在本机磁盘，关闭页面、关闭终端或重启服务后仍可恢复。♻️

- 🗄️ `src/chat_ui/data/chat_history.sqlite`：LangGraph 的会话状态与检查点
- 📋 `src/chat_ui/data/conversations.json`：对话列表、标题、时间、分类
- ❤️ `src/chat_ui/data/feedback.json`：点赞 / 点踩记录（使用后生成）

> 🚫 `data/` 已加入 `.gitignore`，不会提交到仓库。以下说明基于当前 `langgraph` 1.x 的 `SqliteSaver` 实现。

### 🗄️ 1. SQLite：`chat_history.sqlite`

由 LangGraph `SqliteSaver` 自动创建，当前包含两张表：`checkpoints` 和 `writes`。

#### 📌 `checkpoints`：会话检查点

每个 `thread_id` 会随对话轮次产生多个检查点，用于恢复完整上下文。

| 🏷️ 字段 | 📐 类型 | 🔑 主键 | 📝 说明 |
| --- | --- | --- | --- |
| `thread_id` | TEXT | ✅ | 会话 ID（与 JSON 的 `sid`、接口的 `sid` 一致） |
| `checkpoint_ns` | TEXT | ✅ | 检查点命名空间，通常为空字符串 |
| `checkpoint_id` | TEXT | ✅ | 检查点唯一 ID，由 LangGraph 生成 |
| `parent_checkpoint_id` | TEXT | - | 上一个检查点 ID，用于形成版本链 |
| `type` | TEXT | - | 序列化类型标记 |
| `checkpoint` | BLOB | - | 序列化后的状态（消息、工具调用、图片/附件上下文等） |
| `metadata` | BLOB | - | 序列化后的检查点元数据（来源、步骤等） |

- 🧷 联合主键：`(thread_id, checkpoint_ns, checkpoint_id)`
- 🚫 `checkpoint` / `metadata` 是 LangGraph 的序列化数据，**不是可直接阅读的明文**；不要手工修改。
- 🕐 同一会话的最新状态由最新检查点决定。

#### ✍️ `writes`：待提交 / 中间写入

记录图执行过程中各通道（channel）的写入，用于恢复工具调用、中断和状态推进。

| 🏷️ 字段 | 📐 类型 | 🔑 主键 | 📝 说明 |
| --- | --- | --- | --- |
| `thread_id` | TEXT | ✅ | 会话 ID |
| `checkpoint_ns` | TEXT | ✅ | 检查点命名空间 |
| `checkpoint_id` | TEXT | ✅ | 所属检查点 |
| `task_id` | TEXT | ✅ | LangGraph 任务 ID |
| `task_path` | TEXT | - | 任务路径 |
| `idx` | INTEGER | ✅ | 同一任务内的写入序号 |
| `channel` | TEXT | - | 状态通道名称 |
| `type` | TEXT | - | 值类型 |
| `value` | BLOB | - | 序列化后的写入值 |

- 🧷 联合主键：`(thread_id, checkpoint_ns, checkpoint_id, task_id, idx)`
- 🛠️ 这些是 LangGraph 内部状态，不建议直接查询或修改。

#### 🧾 附属文件与索引

- 📇 `checkpoints` / `writes` 会自动创建唯一索引。
- 🌊 运行中可能出现 `chat_history.sqlite-wal`、`chat_history.sqlite-shm`（SQLite WAL 模式）；备份时应一并处理。
- ♻️ 当前连接使用 WAL 模式；正常停止服务后 WAL 会被合并，异常退出时 SQLite 会在下次启动自动恢复。

### 📋 2. JSON：`conversations.json`

保存轻量的会话目录和分类信息，不包含完整聊天内容。格式如下（示例为脱敏数据 🕶️）：

```json
{
  "conversations": [
    {
      "sid": "289997660290",
      "title": "示例对话标题",
      "created": 1796477407.339787,
      "last": 1796477407.339787,
      "category": "cat_ab12cd34"
    }
  ],
  "categories": [
    {
      "id": "cat_ab12cd34",
      "name": "工作"
    }
  ]
}
```

#### 💬 `conversations[]` 字段

| 🏷️ 字段 | 📐 类型 | 📝 说明 |
| --- | --- | --- |
| `sid` | string | 会话 ID，对应 SQLite 的 `thread_id`，也是 URL / 接口中的 `sid` |
| `title` | string | 会话标题，取自首条用户消息（约 28 字符，超出加省略号）；默认「新对话」 |
| `created` | number | 创建时间，Unix 时间戳（秒，含小数） |
| `last` | number | 最后活动时间，Unix 时间戳；`/api/conversations` 返回时映射为 `updated` |
| `category` | string | 分类 ID；空字符串 `""` 表示「未分类」 |

#### 🗃️ `categories[]` 字段

| 🏷️ 字段 | 📐 类型 | 📝 说明 |
| --- | --- | --- |
| `id` | string | 分类 ID，格式 `cat_` + 8 位十六进制 |
| `name` | string | 分类名称，1–20 字符，按大小写不敏感去重 |

- 🧱 顶层必须是对象，包含 `conversations` 与 `categories` 两个数组。
- 🔗 分类 ID 在 `conversations[].category` 中引用；分类被删除时，相关对话的 `category` 会被写回 `""`。
- 🔄 旧版本若是「纯会话数组」格式，启动时会自动兼容读取；下一次保存时升级为上述对象格式。
- 🧷 JSON 通过「写临时文件 → `os.replace`」原子更新；服务运行期间不要手工编辑。
- 📌 `/api/conversations` 返回的 `updated` 对应此处的 `last`。

### 🔗 3. 关联与生命周期

- 🆕 **新会话**：首次发送消息时创建 JSON 条目，并在 SQLite 中创建 `thread_id` 对应检查点。
- 💬 **继续对话**：追加消息后更新 SQLite 检查点；JSON 的 `last`、必要时 `title` 更新。
- 🔄 **重新生成 / 编辑某条回答 / 删除某轮问答**：重写该 `thread_id` 的 SQLite 检查点；JSON 目录保留（删除全部轮次时移除条目）。
- 🗑️ **删除整个会话**：同时删除 JSON 条目与 SQLite 中该 `thread_id` 的检查点 / 写入。
- 🗃️ **分类**：只修改 JSON 的 `categories` 与 `conversations[].category`，不影响 SQLite 聊天内容。
- ⚖️ **数据库为空但 JSON 有条目**：会话仍会出现在列表，但历史为空；反之 JSON 丢失时，SQLite 中的状态无法自动出现在列表。

### 🛡️ 4. 备份与隐私

- 💾 备份 / 迁移前请先停止服务，复制 `chat_history.sqlite`（如有 `-wal` / `-shm` 一并复制）和 `conversations.json`。
- 🧰 也可以使用 SQLite 官方 backup API 在线备份。
- 🔒 历史数据保存在本机，默认未加密；请避免在对话中存放敏感信息，并妥善限制目录权限。

---

## 📁 目录结构

```text
src/chat_ui/
├─ 🐍 server.py           # HTTP 服务 + SSE + LangGraph Agent + 工具
├─ 🧰 lc_utils.py         # 模型接入与通用工具
├─ 🎨 static/
│  ├─ index.html
│  ├─ style.css
│  └─ app.js             # 流式 / 模型 / 图片 / 附件 / 操作栏 / 主题
├─ 🗄️ data/              # 会话历史（运行时生成，已 gitignore）
│  ├─ chat_history.sqlite   # LangGraph checkpoints / writes
│  ├─ conversations.json    # 对话目录、标题、时间、分类
│  └─ feedback.json         # 点赞 / 点踩（使用后生成）
├─ 🧪 tests/             # 单元测试
├─ 📦 requirements.txt
├─ 🐳 Dockerfile
├─ ⚙️ .env.example       # 配置模板（不含真实密钥）
├─ 🪟 run_chat.bat
├─ 🐧 run_chat.sh
├─ 🔎 find_python.ps1    # Windows 自动查找 Anaconda/Miniconda Python
└─ 📖 README.md
```

---

## 🔌 API

| 🚦 方法 | 🛣️ 路径 | 📝 说明 |
| --- | --- | --- |
| 🟢 GET | `/api/models` | 可切换模型及多模态标记 |
| 🟢 GET | `/api/config` | 模型配置与就绪状态 |
| 🟢 GET | `/api/conversations` | 对话列表 + 分类列表 |
| 🟢 GET | `/api/history?sid=...` | 会话历史 |
| 🟢 GET | `/api/tools` | 可用工具列表（含默认开关与风险标记） |
| 🟢 GET | `/api/search?q=...` | 按标题 / 聊天内容全文搜索会话 |
| 🟢 GET | `/health` | 健康检查（就绪状态、模型、会话数） |
| 🔵 POST | `/api/chat/stream` | 流式对话 |
| 🔵 POST | `/api/chat` | 非流式对话 |
| 🔵 POST | `/api/stop` | 停止指定会话正在进行的生成 |
| 🔵 POST | `/api/regenerate/stream` | 重新生成任意一轮回答（SSE） |
| 🔵 POST | `/api/message/edit-user` | 编辑用户提问并重发（SSE） |
| 🔵 POST | `/api/message/update` | 编辑某条回答 |
| 🔵 POST | `/api/message/delete` | 删除某轮问答 |
| 🔵 POST | `/api/conversation/rename` | 手动重命名会话 |
| 🔵 POST | `/api/conversation/pin` | 置顶 / 取消置顶会话 |
| 🔵 POST | `/api/conversation/category` | 移动对话 `{sid,category}` |
| 🔵 POST | `/api/conversations/clear` | 清空全部会话 |
| 🔵 POST | `/api/categories` | 新建分类 `{name}` |
| 🔵 POST | `/api/categories/rename` | 重命名分类 `{id,name}` |
| 🔵 POST | `/api/categories/delete` | 删除分类 `{id}`（对话移到未分类） |
| 🔵 POST | `/api/parse` | 解析 PDF / DOCX 为纯文本 |
| 🔵 POST | `/api/feedback` | 记录点赞 / 点踩 |
| 🔵 POST | `/api/config/reload` | 运行时重载 `.env`（模型 / Key），无需重启 |
| 🔵 POST | `/api/reset` | 删除会话 |

### 📡 SSE 事件

```text
data: {"type":"sid","sid":"...","model":"..."}
data: {"type":"tool","name":"web_search"}
data: {"type":"token","text":"..."}
data: {"type":"tool_result","name":"web_search","args":"...","content":"..."}
data: {"type":"sources","items":[{"title":"...","url":"..."}]}
data: {"type":"done","elapsed":3.2,"tools":[],"chars":88,"title":"...","stopped":false,"compacted":false}
data: {"type":"error","error":"..."}
```

---

## ⚠️ 限制

- 🖼️ 图片输入要求模型支持 OpenAI 兼容的 `image_url` 内容块；也可用 `LLM_VISION_MODELS` 指定多模态模型
- 📐 图片格式：PNG / JPEG / WebP / GIF；单轮最多 4 张，单张 ≤ 6MB
- 📄 文本附件单轮总量约 12 万字符
- 📚 PDF 解析依赖 `pypdf`（未安装时会提示解析失败）；DOCX 使用标准库直接解析
- 🎙️ 语音输入依赖浏览器 Web Speech API（Chrome / Edge 支持较好）
- 🌐 LaTeX / Mermaid / 代码高亮依赖 CDN；内网离线环境下会自动降级为纯文本
- 🐍 `run_python` 会在本机执行模型生成的代码，默认关闭；仅在你信任内容时开启
- 💾 对话历史持久化在 `src/chat_ui/data/`；关闭页面 / 重启服务不会丢失

---

## 🔐 安全与运行参数

可通过环境变量或命令行启用以下能力：

| 🎛️ 变量 / 参数 | 📝 说明 |
| --- | --- |
| `CHAT_AUTH_TOKEN` | 🔑 设置后，所有 `/api/*` 需携带 `Authorization: Bearer <token>`（或 `?token=` / `X-Auth-Token`） |
| `CHAT_RATE_LIMIT` | 🚦 每 IP 每分钟请求上限，默认 120；设为 0 关闭 |
| `CHAT_MAX_CONTEXT_CHARS` | 🧠 触发上下文截断的字符阈值，默认 120000；设为 0 关闭 |
| `CHAT_MCP_CONFIG` | 🔌 MCP 配置文件路径（需安装 `langchain-mcp-adapters`），加载后工具自动出现在 🧰 |
| `--certfile` / `--keyfile` | 🔒 传入 PEM 证书与私钥即以 HTTPS 启动 |
| `--host` / `--port` / `--no-browser` | 🌐 监听地址、端口、是否自动打开浏览器 |

- 🔑 使用令牌时可直接访问 `http://127.0.0.1:8070/?token=你的令牌`，前端会保存并自动附加到请求。
- ❤️ 健康检查：`GET /health`。
- 🪵 结构化日志以 JSON 行输出到 stderr（如 `config_reload`、`api_error`、`server_start`）。

---

## 🧪 测试与打包

```bash
# 🧪 单元测试
python -m unittest discover -s src/chat_ui/tests -v

# 🐳 Docker（在 LangChain 项目根目录执行）
docker build -f src/chat_ui/Dockerfile -t chat-ui .
docker run --rm -p 8070:8070 chat-ui
```

> 💾 如需持久化会话数据，可自行把容器内的 `data` 目录挂载为 Docker 命名卷。

📦 依赖见 `src/chat_ui/requirements.txt`。

---

## 🎨 自定义

- 🔧 换端口：`python server.py --port 9000`
- 🧩 换工具 / 提示词：编辑 `server.py` 中的 `web_search`、`get_weather`、`SYSTEM_PROMPT`
- 🎛️ 换模型：修改 `.env` 的 `LLM_MODELS` / `LLM_VISION_MODELS` 后重启

---

<p align="center">
  <b>⭐ 如果这个项目对你有帮助，欢迎点个 Star！</b><br/>
  🐦 MynaChat · 让会说话的小八哥，跑在你自己的电脑上 ✨<br/>
  <sub>Made with 🐍 Python · 🦜 LangChain · 🧠 LangGraph · ❤️</sub>
</p>
