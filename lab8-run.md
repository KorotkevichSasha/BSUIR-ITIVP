# ЛР8 — Game Media в Docker

В локальном .env в корне нужен JWT_SECRET (можно использовать значение предыдущих лабораторных). Atlas не требуется: Compose передаёт внутренний URI mongodb://db:27017/game_media_lab8.
В VS Code из CourseProject: `docker compose up --build -d`, затем `docker compose ps`.
Открыть http://localhost:8080/ и создать аккаунт для отдельной локальной базы. Чат: http://localhost:8080/chat. Проверка API: http://localhost:8080/api/health.
Nginx отдаёт сборку React и проксирует REST и Socket.IO. MongoDB и Node доступны только в сети проекта. Данные MongoDB сохраняются в именованный том mongodata.
Остановка: `docker compose down` (сохраняет том). Образы загружаются из Docker Hub. При необходимости в .env можно задать полные имена доступных образов в LAB8_NODE_IMAGE, LAB8_NGINX_IMAGE и LAB8_MONGO_IMAGE.
