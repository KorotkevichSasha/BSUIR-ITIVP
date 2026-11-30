# Game Media

Курсовая версия платформы для игровых скриншотов, видео и чата.

Лабораторные версии остались в ветках [26](https://github.com/KorotkevichSasha/BSUIR-ITIVP/tree/26), [27](https://github.com/KorotkevichSasha/BSUIR-ITIVP/tree/27) и [28](https://github.com/KorotkevichSasha/BSUIR-ITIVP/tree/28).

## Запуск

В папке курсового скопируй `.env.example` в `.env`, если файл ещё не создан.
Укажи случайный `JWT_SECRET`. Затем запусти:

```powershell
docker compose up --build -d --wait
```

- [Сайт](http://localhost:8081/) и [чат](http://localhost:8081/chat)
- [Локальный почтовый ящик Mailpit](http://localhost:8026/)
- [Проверка API](http://localhost:8081/api/health)

Нажми «Регистрация по почте», введи email и открой письмо в Mailpit. По ссылке задай имя и пароль.
Ссылка действует 20 минут и используется один раз. Имя видно в коллекции, чат подставляет его при входе.
Если почта недоступна, выбери «Регистрация без почты». После неё можно входить по логину и паролю.
У аккаунта без привязанной почты нет восстановления через email. Чат доступен после входа и проверяет
сессию на сервере при соединении.

Локальный ящик принимает тестовые письма. Для доставки во внешний ящик настрой `SMTP_HOST`,
`SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_REQUIRE_TLS`, `MAIL_FROM` и `PUBLIC_APP_URL`.
Отправитель должен быть разрешён SMTP-провайдером, а адрес приложения — доступен получателю.

Для Google создай OAuth-клиент типа Web application в Google Cloud. Зарегистрируй точный адрес
`http://localhost:8081/api/auth/google/callback` (при развёртывании используй домен приложения).
В локальный `.env` добавь `GOOGLE_CLIENT_ID` и `GOOGLE_CLIENT_SECRET`, затем пересоздай контейнер
командой `docker compose up -d backend`. Кнопка появится после загрузки страницы.
Google-вход поддерживает Gmail и управляемые аккаунты Google Workspace.

## Структура

| Папка | Назначение |
| --- | --- |
| `server/index.js` и `server/app.js` | Запуск HTTP и Socket.IO, настройка Express |
| `server/config` | Соединение с MongoDB |
| `server/features/auth` | Регистрация, подтверждение почты, JWT и SMTP |
| `server/features/posts` | Публикации, вложенные комментарии и правила валидации |
| `server/features/chat` | Игровые комнаты, присутствие и сообщения |
| `client/src/features` | Экраны входа, публикаций и чата |
| `client/src/lib` и `client/src/styles` | HTTP-клиент и общие стили |
| `public/media` | Материалы проекта, доступные по API |
| `client/public` | Обложка интерфейса |

React обращается к `/api` и `/socket.io` на том же адресе. В Docker запросы проксирует Nginx,
при разработке — Vite. Для запуска вне Docker используй `npm start` и `npm --prefix client run dev`,
задав локальные `MONGO_URI`, SMTP и `PUBLIC_APP_URL`.

Проверки: `npm test`, `npm --prefix client test`, `npm run check` (при запущенном Compose).
Иконки интерфейса — [Lucide](https://lucide.dev/), лицензия ISC.
