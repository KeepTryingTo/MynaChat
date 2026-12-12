"""chat_ui/server.py 的轻量单元测试（stdlib unittest）。

运行：
    python -m unittest discover -s src/chat_ui/tests -v
"""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

CHAT_UI_DIR = Path(__file__).resolve().parents[1]
if str(CHAT_UI_DIR) not in sys.path:
    sys.path.insert(0, str(CHAT_UI_DIR))

import server  # noqa: E402


class TestBasicHelpers(unittest.TestCase):
    def test_make_title(self):
        self.assertEqual(server._make_title(""), "新对话")
        self.assertEqual(server._make_title("  hello   world  "), "hello world")
        long = "x" * 40
        self.assertTrue(server._make_title(long).endswith("…"))

    def test_normalize_images_rejects_bad_mime(self):
        with self.assertRaises(ValueError):
            server._normalize_images([{"mime": "text/plain", "data": "abc"}])

    def test_normalize_images_ok(self):
        import base64
        payload = base64.b64encode(b"fake").decode()
        out = server._normalize_images(
            [{"mime": "image/png", "data": payload, "name": "a.png"}]
        )
        self.assertEqual(out[0]["mime"], "image/png")


class TestTools(unittest.TestCase):
    def test_tool_names_from(self):
        picked = server._tool_names_from(["calculator", "nope", "run_python"])
        self.assertIn("calculator", picked)
        self.assertIn("run_python", picked)
        self.assertNotIn("nope", picked)

    def test_defaults_exclude_dangerous(self):
        self.assertNotIn("run_python", server.DEFAULT_TOOL_NAMES)

    def test_calculator(self):
        self.assertIn("84", server.calculator.invoke("12*(3+4)"))
        self.assertIn("1024", server.calculator.invoke("2^10"))
        self.assertIn("过大", server.calculator.invoke("9**999"))

    def test_run_python(self):
        out = server.run_python.invoke("print(2+3)")
        self.assertIn("5", out)

    def test_parse_search_sources(self):
        text = "1. 标题A\n   https://a.com/x\n   摘要\n2. 标题B\n   https://b.com/y\n"
        items = server._parse_search_sources(text)
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0]["url"], "https://a.com/x")

    def test_rank_chunks_keeps_query(self):
        text = "x" * 3000 + " NEEDLE " + "y" * 3000
        picked = server._rank_chunks(text, "NEEDLE", 2000)
        self.assertIn("NEEDLE", picked)

    def test_tools_info(self):
        names = {t["name"] for t in server._tools_info()}
        self.assertIn("calculator", names)
        self.assertIn("run_python", names)


class TestFeedback(unittest.TestCase):
    def test_record_feedback(self):
        old = server.FEEDBACK_FILE
        try:
            with tempfile.TemporaryDirectory() as tmp:
                server.FEEDBACK_FILE = Path(tmp) / "feedback.json"
                status, obj = server._record_feedback({
                    "sid": "t", "turn": 0, "value": "up", "text": "hi",
                })
                self.assertEqual(status, 200)
                self.assertTrue(obj["ok"])
                data = json.loads(server.FEEDBACK_FILE.read_text(encoding="utf-8"))
                self.assertEqual(data[0]["value"], "up")
        finally:
            server.FEEDBACK_FILE = old


if __name__ == "__main__":
    unittest.main()
