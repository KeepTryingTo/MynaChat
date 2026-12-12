"""课程公共工具：统一模型接入、离线兜底 embedding、流式打印。

所有 notebook 共用本文件，避免每节课重复写样板代码。
切换厂商只需要改 .env，不用改代码。
"""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any, Iterable

from dotenv import dotenv_values, load_dotenv

ROOT = Path(__file__).resolve().parent
# 读取环境相关信息
ENV_FILE = ROOT / ".env"
load_dotenv(ENV_FILE, override=False)


def _refresh_env() -> None:
    """按需重新读取 .env，解决“内核常驻后 .env 才创建/修改”导致读到旧配置的问题。

    规则：系统环境变量优先；但空值和模板占位符（含“在此填入”）视为未设置，
    用 .env 的真实值兜底。这样即使内核是在 .env 存在之前启动的，再次调用
    也会自动拿到最新配置，无需重启内核。
    """
    if not ENV_FILE.exists():
        return
    # 加载环境信息
    load_dotenv(ENV_FILE, override=False)
    values = dotenv_values(ENV_FILE)
    for key, value in values.items():
        if not value:
            continue
        current = os.environ.get(key)
        if not current or not str(current).strip() or "在此填入" in str(current):
            os.environ[key] = value

DEFAULT_BASE_URL = os.getenv("LLM_DEFAULT_BASE_URL", "https://api.openai.com/v1")
DEFAULT_MODEL = os.getenv("LLM_DEFAULT_MODEL", "gpt-4o-mini")
DEFAULT_EMBEDDING = "text-embedding-v3"

# 注意：API Key 只从 .env / 环境变量读取，禁止硬编码在本文件里
# （硬编码会覆盖 .env、随代码泄露，且轮换 key 时必须改代码）。

# 可选：某些网关除 API Key 外还需要额外请求头（JWT / 虚拟 Key）。
# 将 LLM_GATEWAY_HOST 设为该网关域名；为空表示使用标准 OpenAI 鉴权。
GATEWAY_HOST = (os.getenv("LLM_GATEWAY_HOST") or "").strip()

# 登录态 / 凭据文件：优先使用 LLM_SESSION_FILE / LLM_AUTH_FILE；
# 未显式配置时，若本机存在常见的本地登录态文件则自动使用（可随时用环境变量覆盖）。
DEFAULT_SESSION_CANDIDATES = (
    Path.home() / ".local" / "share" / "opencode" / "session.json",
)
DEFAULT_AUTH_CANDIDATES = (
    Path.home() / ".local" / "share" / "opencode" / "auth.json",
)


def _resolve_file(env_name: str, candidates) -> Path | None:
    """优先使用环境变量指定的文件；否则返回第一个存在的候选文件。"""
    explicit = (os.getenv(env_name) or "").strip()
    if explicit:
        return Path(explicit)
    for candidate in candidates:
        try:
            if candidate.is_file():
                return candidate
        except Exception:
            continue
    return None


def _gateway_auth(vkey_hint: str | None = None) -> tuple[str | None, dict[str, str]]:
    """可选网关鉴权：返回 (JWT, 额外请求头)。

    - JWT：优先 LLM_JWT，其次登录态文件中的 accessToken；
    - VK：优先 LLM_API_VKEY，其次 vkey_hint，再次凭据文件中的 key。
    """
    vkey = (os.getenv("LLM_API_VKEY") or vkey_hint or "").strip()
    auth_file = _resolve_file("LLM_AUTH_FILE", DEFAULT_AUTH_CANDIDATES)
    if not vkey and auth_file:
        try:
            data = json.loads(auth_file.read_text(encoding="utf-8"))
            vkey = str(data.get("key") or data.get("api_key") or "")
        except Exception:
            vkey = ""

    jwt = (os.getenv("LLM_JWT") or "").strip()
    session_file = _resolve_file("LLM_SESSION_FILE", DEFAULT_SESSION_CANDIDATES)
    if not jwt and session_file:
        try:
            jwt = json.loads(session_file.read_text(encoding="utf-8"))["accessToken"]
        except Exception:
            jwt = ""

    headers = {"x-api-vkey": vkey} if vkey else {}
    return (jwt or None), headers


def llm_ready() -> bool:
    """是否已经配置了可用的 API Key。"""
    _refresh_env()
    key = (os.getenv("LLM_API_KEY") or os.getenv("LLM_API_VKEY")
           or os.getenv("LLM_JWT") or "").strip()
    return bool(key) and "在此填入" not in key


def config_status() -> dict[str, Any]:
    """返回当前生效的模型配置（Key 只显示前缀），用于排查“为什么还是 False”。"""
    _refresh_env()
    key = (os.getenv("LLM_API_KEY") or "").strip()
    file_values = dotenv_values(ENV_FILE) if ENV_FILE.exists() else {}
    if not key:
        source = "未配置"
    elif file_values.get("LLM_API_KEY", "").strip() == key:
        source = ".env"
    else:
        source = "系统环境变量（覆盖 .env）"
    return {
        "ready": llm_ready(),
        "provider": os.getenv("LLM_PROVIDER", "openai"),
        "model": os.getenv("LLM_MODEL", DEFAULT_MODEL),
        "base_url": os.getenv("LLM_BASE_URL", DEFAULT_BASE_URL),
        "key_preview": (key[:6] + "***") if key else "",
        "key_source": source,
        "env_file": str(ENV_FILE),
        "env_file_exists": ENV_FILE.exists(),
    }


def get_chat_model(**kwargs: Any):
    """返回统一的 ChatModel 实例。

    走 OpenAI 兼容协议（/v1/chat/completions），
    因此 DashScope、DeepSeek、硅基流动、vLLM、Ollama 都能用同一套代码。
    """
    from langchain.chat_models import init_chat_model

    _refresh_env()
    if not llm_ready():
        raise RuntimeError(
            "未检测到 LLM_API_KEY。请在项目根目录创建/编辑 .env 并填入 key，"
            "或者直接传 api_key=... 。"
        )

    model = kwargs.pop("model", None) or os.getenv("LLM_MODEL") or DEFAULT_MODEL
    provider = os.getenv("LLM_PROVIDER", "openai")
    base_url = os.getenv("LLM_BASE_URL") or DEFAULT_BASE_URL
    api_key = os.getenv("LLM_API_KEY") or os.getenv("LLM_API_VKEY")
    temperature = float(os.getenv("LLM_TEMPERATURE", "0.7"))

    # 判定是否需要网关额外鉴权：
    #   1) 显式配置 LLM_GATEWAY_HOST 且命中 base_url；
    #   2) 或 API Key 形如虚拟 Key（vk-...）且能取到登录态 JWT（自动识别网关）。
    need_gateway = bool(GATEWAY_HOST) and GATEWAY_HOST in base_url
    if not need_gateway and api_key and api_key.strip().lower().startswith("vk-"):
        jwt_probe, _ = _gateway_auth(api_key)
        need_gateway = bool(jwt_probe)

    extra_headers: dict[str, str] = {}
    if need_gateway:
        jwt, extra_headers = _gateway_auth(api_key)
        if not jwt:
            raise RuntimeError(
                "该网关需要登录态 JWT：请设置环境变量 LLM_JWT，"
                "或通过 LLM_SESSION_FILE 指定含 accessToken 的登录态文件。"
            )
        api_key = jwt

    params: dict[str, Any] = {
        "temperature": temperature,
        "api_key": api_key,
        "base_url": base_url,
    }
    params.update(kwargs)
    if extra_headers:
        merged = dict(params.get("default_headers") or {})
        merged.update(extra_headers)
        params["default_headers"] = merged
    return init_chat_model(model, model_provider=provider, **params)


def get_small_model(**kwargs: Any):
    """更便宜/更快的模型，用于总结、路由等辅助任务。"""
    small = os.getenv("LLM_SMALL_MODEL", os.getenv("LLM_MODEL", DEFAULT_MODEL))
    return get_chat_model(model=small, **kwargs)


def get_embeddings():
    """返回 Embedding 模型；不可用时退化为确定性假向量，保证笔记本能跑通。

    Embedding 可以独立于对话模型配置（EMBEDDING_BASE_URL / EMBEDDING_API_KEY）。
    若未单独配置 embedding，则可能退化使用对话网关或确定性假向量。
    """
    from langchain_core.embeddings import DeterministicFakeEmbedding

    _refresh_env()
    emb_base = (os.getenv("EMBEDDING_BASE_URL") or "").strip()
    emb_key = (os.getenv("EMBEDDING_API_KEY") or "").strip()
    emb_model = os.getenv("EMBEDDING_MODEL", DEFAULT_EMBEDDING)
    chat_base = os.getenv("LLM_BASE_URL") or DEFAULT_BASE_URL

    if not emb_base:
        if GATEWAY_HOST and GATEWAY_HOST in chat_base:
            print(
                "[lc_utils] 当前网关未配置 embedding，RAG 将使用确定性假向量"
                "（流程可跑通，但语义检索结果无意义）。如需真实检索，请在 .env 配置"
                " EMBEDDING_BASE_URL / EMBEDDING_API_KEY / EMBEDDING_MODEL。"
            )
            return DeterministicFakeEmbedding(size=1024)
        if not llm_ready():
            return DeterministicFakeEmbedding(size=1024)
        emb_base = chat_base
        emb_key = emb_key or os.getenv("LLM_API_KEY", "")

    from langchain_openai import OpenAIEmbeddings

    headers: dict[str, str] = {}
    if GATEWAY_HOST and GATEWAY_HOST in emb_base:
        jwt, headers = _gateway_auth(emb_key)
        emb_key = jwt or emb_key

    check = os.getenv("EMBEDDING_CHECK_CTX_LENGTH", "false").lower() == "true"
    return OpenAIEmbeddings(
        model=emb_model,
        api_key=emb_key,
        base_url=emb_base,
        check_embedding_ctx_length=check,
        **({"default_headers": headers} if headers else {}),
    )


_BG_LOOP: Any = None
_BG_THREAD: Any = None


def _get_bg_loop():
    """Jupyter 场景下复用的后台事件循环（全局单例）。"""
    global _BG_LOOP, _BG_THREAD
    import asyncio
    import threading

    if _BG_LOOP is None:
        loop = asyncio.new_event_loop()
        thread = threading.Thread(target=loop.run_forever, daemon=True)
        thread.start()
        _BG_LOOP, _BG_THREAD = loop, thread
    return _BG_LOOP


def run_sync(coro: Any) -> Any:
    """执行协程，兼容 Jupyter（已有事件循环）与普通脚本。

    - 普通脚本：等价于 asyncio.run。
    - Jupyter：内核里已经有事件循环，asyncio.run() 会报
      "cannot be called from a running event loop"；
      这里把协程提交到**同一个后台循环**执行。
      注意必须是同一个循环：AsyncOpenAI 的连接池绑定在创建它的事件循环上，
      每次新建循环会出现 "Event loop is closed"。
    """
    import asyncio

    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)

    future = asyncio.run_coroutine_threadsafe(coro, _get_bg_loop())
    return future.result()


def stream_print(chunks: Iterable[Any]) -> str:
    """打印并拼接流式输出，返回完整文本。"""
    parts: list[str] = []
    for chunk in chunks:
        text = getattr(chunk, "content", chunk)
        if isinstance(text, str) and text:
            print(text, end="", flush=True)
            parts.append(text)
    print()
    return "".join(parts)


def show_mermaid(graph) -> None:
    """在 Jupyter 中渲染 LangGraph 流程图。"""
    from IPython.display import Markdown, display

    try:
        display(Markdown(f"```mermaid\n{graph.get_graph().draw_mermaid()}\n```"))
    except Exception as exc:  # pragma: no cover - 仅演示环境
        print("渲染失败：", exc)
