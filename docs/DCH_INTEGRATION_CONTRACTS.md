# Контракты интеграции с МИС Digital Clinic Hub (DCH)

> Статус: **Ожидается официальная документация API от заказчика (`WAITING_FOR_DCH_API`)**.
> В соответствии с требованиями безопасности и архитектуры, текущая реализация использует `UnconfiguredDchMisAdapter`, который **не выдумывает URL** и **не имитирует успешное подключение**.

## 1. Доменные порты (`DchMisAdapterPort`)

| Домен | Методы порта | Что ожидается от МИС DCH |
| --- | --- | --- |
| **ЭМК пациента** | `findPatientByExternalId`, `pushAdmissionEvent` | OpenAPI/Swagger поиска пациента по ИИН/ID карты, эндпоинт фиксации поступления/выписки |
| **Расписание** | `fetchReferralSchedule` | Эндпоинт списка направлений на дневной стационар по дате и профилю |
| **Склад DCH** | `checkWarehouseStock` | Справочник номенклатуры, остатки по отделению, API списания/резервирования |
| **Биллинг DCH** | `exportInvoiceToBilling` | Тарифная сетка услуг/койко-дней, API передачи счетов и получения статуса оплаты |
| **Общий аудит** | `forwardAuditEvent` | Единый коллектор событий безопасности и клинических действий |

## 2. Порядок подключения после получения ТЗ
1. Задать `DCH_MIS_ENABLED=true`, `DCH_MIS_BASE_URL` и `DCH_MIS_API_KEY` в `backend/.env`.
2. Создать `HttpDchMisAdapter implements DchMisAdapterPort` в `backend/src/modules/integrations/`.
3. Переключить DI-провайдер `DCH_MIS_ADAPTER` в `IntegrationsModule`.
4. Проверить статус через `GET /api/v1/integrations/dch/status` и `GET /api/v1/integrations/dch/contracts`.
