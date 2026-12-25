# DCH Day Hospital (Модуль дневного стационара)

Техническая основа медицинской информационной системы дневного стационара для **Digital Clinic Hub**.

## Стек
- **Backend**: NestJS 12, TypeScript, Node.js, PostgreSQL, Prisma 6
- **Frontend**: React 19, TypeScript, Vite, React Router 7, Lucide Icons
- **Архитектура**: REST API (`/api/v1`), модульный монолит

## Структура проекта
```text
C:\DCH
├── backend/              # NestJS REST API + Prisma + модули домена
│   ├── prisma/           # schema.prisma и seed.ts (синтетические данные)
│   ├── src/
│   │   ├── common/       # PrismaService, RBAC, scrypt, токены, фильтр ошибок
│   │   ├── config/       # Конфигурация переменных окружения
│   │   └── modules/      # Все 15 доменных модулей + health
│   └── .env.example
├── frontend/             # React + TypeScript + Vite интерфейс (12 страниц)
│   ├── src/
│   │   ├── api/          # Типизированный клиент REST API
│   │   ├── components/   # AppShell, LoginModal, StatusBadge
│   │   ├── context/      # AppContext (авторизация + мониторинг health)
│   │   └── pages/        # 12 рабочих страниц
│   └── .env.example
└── docs/
    └── ARCHITECTURE.md   # Архитектура модулей, RBAC, контракт интеграции DCH
```

## Быстрый запуск (локально)

### 1. Настройка переменных окружения
Скопируйте шаблоны и заполните реальные локальные значения (файлы `.env` не должны попадать в git):

```powershell
Copy-Item C:\DCH\backend\.env.example C:\DCH\backend\.env
Copy-Item C:\DCH\frontend\.env.example C:\DCH\frontend\.env
```

В `backend/.env` обязательно укажите:
- `DATABASE_URL` — строка подключения к PostgreSQL.
- `AUTH_TOKEN_SECRET` — случайная секретная строка (не оставляйте `CHANGE_ME_...`).

### 2. База данных и Prisma
```powershell
cd C:\DCH\backend
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
```

> В `seed.ts` создаются **только синтетические учебные записи** (9 демо-сотрудников по ролям, 2 отделения, 5 палат, 20 коек, 25 вымышленных пациентов, 12 активных и 13 выписанных госпитализаций, назначения, наблюдения, списания и счета в `₸`). Пароль для демо-пользователей обязательно задаётся в `backend/.env` через переменную `SEED_DEFAULT_PASSWORD`.

### 3. Запуск Backend
```powershell
cd C:\DCH\backend
npm run start:dev
```
Проверка состояния API: `http://localhost:3000/api/v1/health`

### 4. Запуск Frontend
```powershell
cd C:\DCH\frontend
npm run dev
```
Интерфейс будет доступен по адресу: `http://localhost:5173`

## Полезные команды проверки
- Backend сборка: `npm --prefix C:\DCH\backend run build`
- Backend тесты: `npm --prefix C:\DCH\backend test`
- Backend линт: `npm --prefix C:\DCH\backend run lint`
- Frontend сборка: `npm --prefix C:\DCH\frontend run build`
- Frontend проверка типов: `npm --prefix C:\DCH\frontend run typecheck`

## Статус интеграции с DCH MIS API
Документация API основной МИС Digital Clinic Hub пока не предоставлена. Реализован порт `DchMisAdapterPort` и честный адаптер `UnconfiguredDchMisAdapter`, который явно сообщает `disabled` / `not_configured` и не имитирует успешную синхронизацию.

Подробнее: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).
