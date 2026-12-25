# Архитектура модуля «DCH Дневной стационар»

## 1. Общая схема
Система построена как **модульный монолит** с REST API (`api/v1`):
- **Backend**: NestJS 12, TypeScript, Node.js, PostgreSQL, Prisma 6.
- **Frontend**: React 19, TypeScript, Vite, React Router 7.
- **Аутентификация и RBAC**: HMAC-SHA256 подписанные Bearer-токены (`AUTH_TOKEN_SECRET`), пароли хранятся исключительно как `scrypt:<salt>:<hash>` (с проверкой через `timingSafeEqual`).
- **Аудит**: глобальный `AuditModule` фиксирует значимые операции (вход, изменение статуса койки, создание пациента, госпитализация, выписка).

## 2. Карта backend-модулей (`backend/src/modules/`)

| Модуль | Статус этапа 1 | Назначение |
| --- | --- | --- |
| `health` | Реализован | `GET /api/v1/health` — статус API, PostgreSQL и интеграции DCH |
| `auth` | Реализован | Вход (`POST /auth/login`), профиль (`GET /auth/me`), проверка scrypt |
| `roles` | Реализован | Управление ролями и матрицей разрешений |
| `users` | Реализован | Управление пользователями (без утечки `passwordHash`), блокировка |
| `departments` | Реализован | Отделения дневного стационара |
| `wards` | Реализован | Палаты с привязкой к отделению и вместимостью |
| `beds` | Реализован | Коечный фонд, сводка (`GET /beds/summary`), смена статуса |
| `patients` | Реализован | Реестр пациентов, поиск, карточка, история госпитализаций |
| `admissions` | Реализован | Госпитализация с атомарной Prisma-транзакцией (занятие койки) |
| `discharge` | Реализован | Очередь на выписку и завершение случая (койка → `CLEANING`) |
| `audit` | Реализован | Журнал аудита действий и фильтрация по сущностям |
| `integrations` | Адаптер-порт | Контракт `DchMisAdapterPort` + честный `UnconfiguredDchMisAdapter` |
| `treatments` | Этап 2 | Курсы лечения и процедуры (`501 Not Implemented`) |
| `prescriptions` | Этап 2 | Врачебные назначения и лист выполнения (`501 Not Implemented`) |
| `observations` | Этап 2 | Витальные показатели и динамика (`501 Not Implemented`) |
| `billing` | Этап 2 | Тарифы, услуги и расчёты (ожидает согласования с МИС) |

## 3. Базовая матрица RBAC (из `prisma/seed.ts`)

| Роль | Код | Ключевые права |
| --- | --- | --- |
| Администратор системы | `ADMIN` | `*` |
| Врач дневного стационара | `DOCTOR` | `patients:*`, `beds:read`, `admissions:*`, `prescriptions:*`, `observations:*`, `discharge:write`, `reports:read` |
| Медицинская сестра | `NURSE` | `patients:read`, `beds:*`, `admissions:read`, `prescriptions:read`, `observations:*` |
| Регистратор | `RECEPTIONIST` | `patients:*`, `beds:read`, `admissions:*`, `billing:read` |
| Аудитор | `AUDITOR` | `reports:read`, `audit:read`, `patients:read`, `admissions:read` |

## 4. Контракт интеграции с DCH MIS API
Документация API основной МИС Digital Clinic Hub **ещё не предоставлена**.
В `backend/src/modules/integrations/` определены:
- `dch-mis.port.ts` — интерфейс `DchMisAdapterPort` и токен DI `DCH_MIS_ADAPTER`.
- `unconfigured-dch-mis.adapter.ts` — реализация по умолчанию, которая:
  - возвращает `status: "disabled"` или `"not_configured"` в `/api/v1/integrations/dch/status`;
  - выбрасывает `503 Service Unavailable` при вызове методов синхронизации, исключая фиктивное «успешное» подключение.

После получения официальной спецификации API достаточно создать `HttpDchMisAdapter implements DchMisAdapterPort` и переключить провайдер в `IntegrationsModule`.
