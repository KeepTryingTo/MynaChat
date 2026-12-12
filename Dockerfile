# 构建（在 LangChain 项目根目录执行）：
#   docker build -f src/chat_ui/Dockerfile -t chat-ui .
# 运行：
#   docker run --rm -p 8070:8070 -v chat-ui-data:/app/src/chat_ui/data chat-ui
FROM python:3.12-slim

WORKDIR /app

COPY src/chat_ui/requirements.txt /app/chat_ui-requirements.txt
RUN pip install --no-cache-dir -r /app/chat_ui-requirements.txt

COPY . /app

EXPOSE 8070

CMD ["python", "src/chat_ui/server.py", "--host", "0.0.0.0", "--port", "8070", "--no-browser"]
