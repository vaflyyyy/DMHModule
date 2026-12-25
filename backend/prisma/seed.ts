import { createHash, randomBytes, scryptSync } from 'node:crypto';
import {
  AdmissionStatus,
  BedStatus,
  BedType,
  CatalogCategory,
  ExecutionStatus,
  Gender,
  InvoiceStatus,
  PatientStatus,
  PrescriptionStatus,
  PrescriptionType,
  PrismaClient,
  ShiftType,
  WardGenderPolicy,
} from '@prisma/client';

const prisma = new PrismaClient();

function deterministicUuid(key: string): string {
  const hex = createHash('sha256').update(`dch-seed:${key}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function daysAgo(days: number, hour = 9, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

async function main() {
  const demoPassword = process.env.SEED_DEFAULT_PASSWORD;
  if (!demoPassword) {
    throw new Error(
      'Переменная окружения SEED_DEFAULT_PASSWORD не задана в .env.',
    );
  }

  console.log('Инициализация идемпотентных демо-данных DCH Day Hospital...');

  const roleDefs = [
    {
      code: 'ADMIN',
      name: 'Администратор системы',
      description:
        'Полный доступ к настройкам, пользователям, ролям и журналу аудита.',
      permissions: ['*'],
      isSystem: true,
    },
    {
      code: 'DOCTOR',
      name: 'Врач дневного стационара',
      description:
        'Работа с пациентами, госпитализациями, назначениями и выпиской.',
      permissions: [
        'patients:read',
        'patients:write',
        'beds:read',
        'beds:write',
        'admissions:read',
        'admissions:write',
        'prescriptions:read',
        'prescriptions:write',
        'observations:read',
        'observations:write',
        'observations:thresholds:write',
        'discharge:write',
        'billing:read',
        'reports:read',
      ],
      isSystem: true,
    },
    {
      code: 'NURSE',
      name: 'Медицинская сестра',
      description:
        'Управление коечным фондом, наблюдения, смены и исполнение назначений.',
      permissions: [
        'patients:read',
        'beds:read',
        'beds:write',
        'admissions:read',
        'prescriptions:read',
        'prescriptions:execute',
        'observations:read',
        'observations:write',
        'billing:read',
      ],
      isSystem: true,
    },
    {
      code: 'RECEPTIONIST',
      name: 'Регистратор',
      description: 'Регистрация пациентов, оформление госпитализаций и биллинг.',
      permissions: [
        'patients:read',
        'patients:write',
        'beds:read',
        'admissions:read',
        'admissions:write',
        'billing:read',
        'billing:write',
      ],
      isSystem: true,
    },
    {
      code: 'AUDITOR',
      name: 'Аудитор / контроль качества',
      description: 'Доступ только на чтение к отчётам и журналу аудита.',
      permissions: [
        'reports:read',
        'audit:read',
        'patients:read',
        'admissions:read',
      ],
      isSystem: true,
    },
  ];

  const rolesByCode = new Map<string, string>();
  for (const role of roleDefs) {
    const record = await prisma.role.upsert({
      where: { code: role.code },
      update: {
        name: role.name,
        description: role.description,
        permissions: role.permissions,
      },
      create: role,
    });
    rolesByCode.set(role.code, record.id);
  }

  // 1-3 вымышленных демо-пользователя на каждую роль (учётная запись владельца не затрагивается)
  const staffDefs = [
    {
      email: 'admin.demo@dch.local',
      fullName: 'Сагитов Марат Демо-Админ',
      position: 'Системный администратор',
      phone: '+7 (700) 000-01-01',
      roleCode: 'ADMIN',
    },
    {
      email: 'doctor.demo@dch.local',
      fullName: 'Ахметова Динара Демо-Врач',
      position: 'Заведующая дневным стационаром',
      phone: '+7 (700) 000-02-01',
      roleCode: 'DOCTOR',
    },
    {
      email: 'doctor2.demo@dch.local',
      fullName: 'Нуртазин Ерлан Демо-Врач',
      position: 'Врач-терапевт',
      phone: '+7 (700) 000-02-02',
      roleCode: 'DOCTOR',
    },
    {
      email: 'nurse.demo@dch.local',
      fullName: 'Серикова Айгуль Демо-Медсестра',
      position: 'Старшая медицинская сестра',
      phone: '+7 (700) 000-03-01',
      roleCode: 'NURSE',
    },
    {
      email: 'nurse2.demo@dch.local',
      fullName: 'Тлеуова Мадина Демо-Медсестра',
      position: 'Палатная медицинская сестра',
      phone: '+7 (700) 000-03-02',
      roleCode: 'NURSE',
    },
    {
      email: 'nurse3.demo@dch.local',
      fullName: 'Омарова Гульнар Демо-Медсестра',
      position: 'Процедурная медицинская сестра',
      phone: '+7 (700) 000-03-03',
      roleCode: 'NURSE',
    },
    {
      email: 'reception.demo@dch.local',
      fullName: 'Калиева Асем Демо-Регистратор',
      position: 'Медицинский регистратор',
      phone: '+7 (700) 000-04-01',
      roleCode: 'RECEPTIONIST',
    },
    {
      email: 'auditor.demo@dch.local',
      fullName: 'Жумабеков Тимур Демо-Аудитор',
      position: 'Специалист контроля качества',
      phone: '+7 (700) 000-05-01',
      roleCode: 'AUDITOR',
    },
  ];

  const usersByEmail = new Map<string, string>();
  for (const s of staffDefs) {
    const roleId = rolesByCode.get(s.roleCode)!;
    const u = await prisma.user.upsert({
      where: { email: s.email },
      update: {
        fullName: s.fullName,
        position: s.position,
        phone: s.phone,
        roleId,
        isActive: true,
      },
      create: {
        email: s.email,
        fullName: s.fullName,
        position: s.position,
        phone: s.phone,
        passwordHash: hashPassword(demoPassword),
        roleId,
        isActive: true,
      },
    });
    usersByEmail.set(s.email, u.id);
  }

  const doc1Id = usersByEmail.get('doctor.demo@dch.local')!;
  const doc2Id = usersByEmail.get('doctor2.demo@dch.local')!;
  const nurse1Id = usersByEmail.get('nurse.demo@dch.local')!;
  const nurse2Id = usersByEmail.get('nurse2.demo@dch.local')!;
  const nurse3Id = usersByEmail.get('nurse3.demo@dch.local')!;

  const deptTherapy = await prisma.department.upsert({
    where: { code: 'DS-THERAPY' },
    update: { name: 'Терапевтический дневной стационар', floor: 3 },
    create: {
      code: 'DS-THERAPY',
      name: 'Терапевтический дневной стационар',
      floor: 3,
      description: 'Инфузионная терапия, наблюдение и восстановление.',
      isActive: true,
    },
  });

  const deptProcedures = await prisma.department.upsert({
    where: { code: 'DS-PROC' },
    update: { name: 'Процедурно-наблюдательный стационар', floor: 4 },
    create: {
      code: 'DS-PROC',
      name: 'Процедурно-наблюдательный стационар',
      floor: 4,
      description: 'Малоинвазивные процедуры и кратковременное наблюдение.',
      isActive: true,
    },
  });

  // 5 палат по 4 койки = 20 коек (12 OCCUPIED, 5 AVAILABLE, 1 RESERVED, 1 CLEANING, 1 MAINTENANCE)
  const wardDefs = [
    { deptId: deptTherapy.id, code: '301', name: 'Палата 301 (Инфузионная)', type: BedType.INFUSION },
    { deptId: deptTherapy.id, code: '302', name: 'Палата 302 (Наблюдение)', type: BedType.OBSERVATION },
    { deptId: deptTherapy.id, code: '303', name: 'Палата 303 (Наблюдение)', type: BedType.OBSERVATION },
    { deptId: deptProcedures.id, code: '401', name: 'Палата 401 (Процедурная)', type: BedType.INFUSION },
    { deptId: deptProcedures.id, code: '402', name: 'Палата 402 (Интенсивная)', type: BedType.INTENSIVE },
  ];

  const bedStatusByCode: Record<string, BedStatus> = {
    '301-1': BedStatus.OCCUPIED,
    '301-2': BedStatus.OCCUPIED,
    '301-3': BedStatus.OCCUPIED,
    '301-4': BedStatus.OCCUPIED,
    '302-1': BedStatus.OCCUPIED,
    '302-2': BedStatus.OCCUPIED,
    '302-3': BedStatus.OCCUPIED,
    '302-4': BedStatus.AVAILABLE,
    '303-1': BedStatus.OCCUPIED,
    '303-2': BedStatus.OCCUPIED,
    '303-3': BedStatus.AVAILABLE,
    '303-4': BedStatus.RESERVED,
    '401-1': BedStatus.OCCUPIED,
    '401-2': BedStatus.OCCUPIED,
    '401-3': BedStatus.AVAILABLE,
    '401-4': BedStatus.CLEANING,
    '402-1': BedStatus.OCCUPIED,
    '402-2': BedStatus.AVAILABLE,
    '402-3': BedStatus.AVAILABLE,
    '402-4': BedStatus.MAINTENANCE,
  };

  const occupiedBedCodes = Object.entries(bedStatusByCode)
    .filter(([, st]) => st === BedStatus.OCCUPIED)
    .map(([code]) => code);

  const bedsByCode = new Map<string, { id: string; wardId: string; deptId: string }>();
  for (const w of wardDefs) {
    const ward = await prisma.ward.upsert({
      where: { departmentId_code: { departmentId: w.deptId, code: w.code } },
      update: { name: w.name, capacity: 4 },
      create: {
        code: w.code,
        name: w.name,
        departmentId: w.deptId,
        capacity: 4,
        genderPolicy: WardGenderPolicy.MIXED,
      },
    });

    for (let idx = 1; idx <= 4; idx += 1) {
      const bedCode = `${w.code}-${idx}`;
      const status = bedStatusByCode[bedCode] ?? BedStatus.AVAILABLE;
      const bed = await prisma.bed.upsert({
        where: { wardId_code: { wardId: ward.id, code: bedCode } },
        update: { status, bedType: w.type },
        create: {
          code: bedCode,
          wardId: ward.id,
          bedType: w.type,
          status,
        },
      });
      bedsByCode.set(bedCode, { id: bed.id, wardId: ward.id, deptId: w.deptId });
    }
  }

  // Шаблоны эпикризов
  const templates = [
    {
      code: 'TPL-THERAPY',
      title: 'Стандартный терапевтический эпикриз',
      diagnosisCode: 'I10',
      summaryTemplate:
        'Пациент прошёл курс терапии в условиях дневного стационара. Состояние при выписке удовлетворительное, гемодинамика стабильная.',
      recommendationsTemplate:
        'Соблюдение режима, контроль АД 2 раза в сутки, продолжение базовой терапии, явка к участковому врачу через 14 дней.',
    },
    {
      code: 'TPL-INFUSION',
      title: 'Курс инфузионной терапии',
      diagnosisCode: 'E86',
      summaryTemplate:
        'Проведён полный курс инфузионной терапии без побочных реакций. Переносимость препаратов удовлетворительная.',
      recommendationsTemplate:
        'Обильный питьевой режим, сбалансированное питание, повторный осмотр при необходимости.',
    },
  ];
  for (const tpl of templates) {
    await prisma.dischargeTemplate.upsert({
      where: { code: tpl.code },
      update: {},
      create: tpl,
    });
  }

  // Демонстрационный каталог услуг и расходников (в тенге ₸)
  const catalogItems = [
    { code: 'SRV-CONSULT', name: 'Осмотр врача дневного стационара', category: CatalogCategory.SERVICE, unit: 'усл', unitPrice: 4500 },
    { code: 'PRC-INFUSION', name: 'Внутривенная капельная инфузия', category: CatalogCategory.PROCEDURE, unit: 'проц', unitPrice: 2800 },
    { code: 'PRC-ECG', name: 'ЭКГ в 12 отведениях', category: CatalogCategory.PROCEDURE, unit: 'проц', unitPrice: 3200 },
    { code: 'MED-NACL', name: 'Натрия хлорид 0.9% 250 мл', category: CatalogCategory.MEDICATION, unit: 'фл', unitPrice: 450 },
    { code: 'MED-VITC', name: 'Аскорбиновая кислота 5% 2 мл', category: CatalogCategory.MEDICATION, unit: 'амп', unitPrice: 350 },
    { code: 'CON-IVSET', name: 'Система для инфузий стерильная', category: CatalogCategory.CONSUMABLE, unit: 'компл', unitPrice: 600 },
  ];
  const catalogByCode = new Map<string, { id: string; name: string; category: CatalogCategory; unit: string; unitPrice: number }>();
  for (const item of catalogItems) {
    const rec = await prisma.serviceCatalogItem.upsert({
      where: { code: item.code },
      update: { name: item.name, category: item.category, unit: item.unit, unitPrice: item.unitPrice },
      create: item,
    });
    catalogByCode.set(item.code, { ...item, id: rec.id });
  }

  // 25 вымышленных пациентов
  const patientSpecs: Array<{
    last: string;
    first: string;
    mid: string;
    gender: Gender;
    birth: string;
    h: number;
    w: number;
    blood: string;
    allergy: string;
    chronic: string;
  }> = [
    { last: 'Абдрахманов', first: 'Азамат', mid: 'Серикович', gender: 'MALE', birth: '1978-03-14', h: 176, w: 82.5, blood: 'A(II) Rh+', allergy: 'Не выявлено', chronic: 'Артериальная гипертензия' },
    { last: 'Байжанова', first: 'Айжан', mid: 'Маратовна', gender: 'FEMALE', birth: '1986-07-22', h: 164, w: 59.0, blood: 'O(I) Rh+', allergy: 'Пенициллин', chronic: 'Хронический гастрит' },
    { last: 'Ермеков', first: 'Даурен', mid: 'Кайратович', gender: 'MALE', birth: '1969-11-05', h: 179, w: 88.0, blood: 'B(III) Rh+', allergy: 'Не выявлено', chronic: 'Сахарный диабет 2 типа' },
    { last: 'Касымова', first: 'Гульмира', mid: 'Талгатовна', gender: 'FEMALE', birth: '1991-02-18', h: 168, w: 61.5, blood: 'AB(IV) Rh+', allergy: 'Лидокаин', chronic: 'Вегетососудистая дистония' },
    { last: 'Жунусов', first: 'Бауыржан', mid: 'Омарович', gender: 'MALE', birth: '1982-09-30', h: 181, w: 85.0, blood: 'O(I) Rh-', allergy: 'Не выявлено', chronic: 'Остеохондроз поясничного отдела' },
    { last: 'Садвакасова', first: 'Алия', mid: 'Болатовна', gender: 'FEMALE', birth: '1974-05-12', h: 162, w: 68.0, blood: 'A(II) Rh+', allergy: 'Сульфаниламиды', chronic: 'Хронический бронхит' },
    { last: 'Мухамеджанов', first: 'Тимур', mid: 'Ерланович', gender: 'MALE', birth: '1994-12-03', h: 183, w: 77.0, blood: 'B(III) Rh+', allergy: 'Не выявлено', chronic: 'Не указаны' },
    { last: 'Искакова', first: 'Диана', mid: 'Алибековна', gender: 'FEMALE', birth: '1989-04-25', h: 170, w: 57.5, blood: 'O(I) Rh+', allergy: 'Цитрусовые', chronic: 'Анемия лёгкой степени' },
    { last: 'Тасмагамбетов', first: 'Нурсултан', mid: 'Аскарович', gender: 'MALE', birth: '1965-08-19', h: 174, w: 91.0, blood: 'A(II) Rh-', allergy: 'Йод', chronic: 'ИБС, стабильная стенокардия' },
    { last: 'Куанышева', first: 'Мадина', mid: 'Сабитовна', gender: 'FEMALE', birth: '1996-01-09', h: 166, w: 54.0, blood: 'B(III) Rh+', allergy: 'Не выявлено', chronic: 'Не указаны' },
    { last: 'Рахимжанов', first: 'Руслан', mid: 'Бахытович', gender: 'MALE', birth: '1980-06-17', h: 177, w: 80.0, blood: 'O(I) Rh+', allergy: 'Аспирин', chronic: 'Бронхиальная астма' },
    { last: 'Досмагамбетова', first: 'Жанна', mid: 'Ериковна', gender: 'FEMALE', birth: '1972-10-28', h: 161, w: 71.0, blood: 'A(II) Rh+', allergy: 'Не выявлено', chronic: 'Гипотиреоз' },
    { last: 'Сулейменов', first: 'Арман', mid: 'Канатович', gender: 'MALE', birth: '1987-03-04', h: 180, w: 79.5, blood: 'AB(IV) Rh+', allergy: 'Не выявлено', chronic: 'Не указаны' },
    { last: 'Тулегенова', first: 'Сауле', mid: 'Муратовна', gender: 'FEMALE', birth: '1963-12-11', h: 159, w: 69.0, blood: 'O(I) Rh+', allergy: 'Новокаин', chronic: 'Гипертоническая болезнь' },
    { last: 'Кенжебеков', first: 'Олжас', mid: 'Даниярович', gender: 'MALE', birth: '1992-07-08', h: 175, w: 73.0, blood: 'B(III) Rh-', allergy: 'Не выявлено', chronic: 'Хронический тонзиллит' },
    { last: 'Аманжолова', first: 'Ляззат', mid: 'Сериковна', gender: 'FEMALE', birth: '1984-11-23', h: 165, w: 62.0, blood: 'A(II) Rh+', allergy: 'Пыльца берёзы', chronic: 'Аллергический ринит' },
    { last: 'Бекмуратов', first: 'Санжар', mid: 'Тимурович', gender: 'MALE', birth: '1976-02-15', h: 178, w: 86.5, blood: 'O(I) Rh+', allergy: 'Не выявлено', chronic: 'Подагра' },
    { last: 'Смагулова', first: 'Асель', mid: 'Нурлановна', gender: 'FEMALE', birth: '1990-05-30', h: 167, w: 58.5, blood: 'B(III) Rh+', allergy: 'Не выявлено', chronic: 'Не указаны' },
    { last: 'Кожахметов', first: 'Айдос', mid: 'Габитович', gender: 'MALE', birth: '1971-09-14', h: 172, w: 84.0, blood: 'A(II) Rh+', allergy: 'Цефтриаксон', chronic: 'Хронический пиелонефрит' },
    { last: 'Нурпеисова', first: 'Зарина', mid: 'Азаматовна', gender: 'FEMALE', birth: '1995-08-03', h: 163, w: 55.0, blood: 'O(I) Rh-', allergy: 'Не выявлено', chronic: 'Не указаны' },
    { last: 'Токтаров', first: 'Алишер', mid: 'Маратович', gender: 'MALE', birth: '1983-04-07', h: 182, w: 87.0, blood: 'AB(IV) Rh+', allergy: 'Не выявлено', chronic: 'Дислипидемия' },
    { last: 'Шаймерденова', first: 'Карлыгаш', mid: 'Болатовна', gender: 'FEMALE', birth: '1968-01-27', h: 160, w: 72.5, blood: 'A(II) Rh+', allergy: 'Витамин B1', chronic: 'Артроз коленных суставов' },
    { last: 'Аубакиров', first: 'Еркебулан', mid: 'Асылбекович', gender: 'MALE', birth: '1993-10-16', h: 179, w: 74.5, blood: 'B(III) Rh+', allergy: 'Не выявлено', chronic: 'Не указаны' },
    { last: 'Мамбетова', first: 'Томирис', mid: 'Ержановна', gender: 'FEMALE', birth: '1988-06-21', h: 169, w: 60.0, blood: 'O(I) Rh+', allergy: 'Не выявлено', chronic: 'Мигрень' },
    { last: 'Жаксылыков', first: 'Куаныш', mid: 'Берикович', gender: 'MALE', birth: '1975-12-29', h: 173, w: 81.0, blood: 'A(II) Rh-', allergy: 'Не выявлено', chronic: 'ХОБЛ' },
  ];

  const patients: Array<{ id: string; cardNo: string; index: number }> = [];
  for (let i = 0; i < patientSpecs.length; i += 1) {
    const p = patientSpecs[i];
    const num = String(i + 1).padStart(4, '0');
    const cardNo = `DEMO-DS-${num}`;
    const isActive = i < 12;
    const rec = await prisma.patient.upsert({
      where: { medicalCardNo: cardNo },
      update: {
        lastName: p.last,
        firstName: p.first,
        middleName: p.mid,
        birthDate: new Date(p.birth),
        gender: p.gender,
        heightCm: p.h,
        weightKg: p.w,
        bloodGroup: p.blood,
        allergies: p.allergy,
        chronicConditions: p.chronic,
        status: isActive ? PatientStatus.IN_TREATMENT : PatientStatus.DISCHARGED,
      },
      create: {
        medicalCardNo: cardNo,
        nationalId: `85010100${num}`,
        lastName: p.last,
        firstName: p.first,
        middleName: p.mid,
        birthDate: new Date(p.birth),
        gender: p.gender,
        phone: `+7 (700) 000-${String(i + 10).padStart(2, '0')}-${String((i * 3 + 11) % 90 + 10)}`,
        email: `patient.${num}@demo.dch.local`,
        address: `г. Астана, ул. Демонстрационная, д. ${i + 1}`,
        occupation: 'Сотрудник организации (демо)',
        insuranceOrg: 'ФСМС (демо)',
        insuranceNo: `DEMO-POL-${num}`,
        emergencyContactName: `Контактный Лицо ${num}`,
        emergencyContactPhone: `+7 (700) 001-${String(i + 10).padStart(2, '0')}-99`,
        heightCm: p.h,
        weightKg: p.w,
        bloodGroup: p.blood,
        allergies: p.allergy,
        chronicConditions: p.chronic,
        status: isActive ? PatientStatus.IN_TREATMENT : PatientStatus.DISCHARGED,
      },
    });
    patients.push({ id: rec.id, cardNo, index: i });
  }

  const diagnoses = [
    { code: 'I10', text: 'Эссенциальная (первичная) гипертензия' },
    { code: 'E86', text: 'Уменьшение объёма жидкости, курс инфузионной терапии' },
    { code: 'J20.9', text: 'Острый бронхит неуточнённый' },
    { code: 'M54.5', text: 'Боль внизу спины, восстановительная терапия' },
    { code: 'K29.5', text: 'Хронический гастрит в стадии обострения' },
  ];

  const allBedEntries = Array.from(bedsByCode.values());
  const admissions: Array<{ id: string; number: string; isActive: boolean; index: number; deptId: string }> = [];

  // 12 активных + 13 выписанных госпитализаций за последние 14 дней
  for (let i = 0; i < 25; i += 1) {
    const isActive = i < 12;
    const admNumber = `ADM-DEMO-${String(i + 1).padStart(4, '0')}`;
    const diag = diagnoses[i % diagnoses.length];
    const doctorId = i % 2 === 0 ? doc1Id : doc2Id;
    const nurseId = [nurse1Id, nurse2Id, nurse3Id][i % 3];

    const bedRef = isActive
      ? bedsByCode.get(occupiedBedCodes[i])!
      : allBedEntries[i % allBedEntries.length];

    const admitDayOffset = isActive ? (i % 5) : 3 + (i % 11);
    const admittedAt = daysAgo(admitDayOffset, 9 + (i % 4), 15);
    const dischargedAt = isActive
      ? null
      : daysAgo(Math.max(0, admitDayOffset - (1 + (i % 2))), 16, 30);

    const adm = await prisma.admission.upsert({
      where: { admissionNumber: admNumber },
      update: {
        patientId: patients[i].id,
        departmentId: bedRef.deptId,
        wardId: bedRef.wardId,
        bedId: bedRef.id,
        attendingDoctorId: doctorId,
        attendingNurseId: nurseId,
        diagnosisCode: diag.code,
        diagnosisText: diag.text,
        status: isActive ? AdmissionStatus.ACTIVE : AdmissionStatus.DISCHARGED,
        admittedAt,
        dischargedAt,
        bedDailyRate: 8500,
      },
      create: {
        admissionNumber: admNumber,
        patientId: patients[i].id,
        departmentId: bedRef.deptId,
        wardId: bedRef.wardId,
        bedId: bedRef.id,
        attendingDoctorId: doctorId,
        attendingNurseId: nurseId,
        referralNumber: `НАПР-2026-${String(i + 101)}`,
        referralDoctor: 'Поликлинический терапевт (демо)',
        referralOrg: 'Городская поликлиника №1 (демо)',
        diagnosisCode: diag.code,
        diagnosisText: diag.text,
        treatmentPlan: 'Инфузионная терапия, динамическое наблюдение витальных показателей.',
        status: isActive ? AdmissionStatus.ACTIVE : AdmissionStatus.DISCHARGED,
        admittedAt,
        dischargedAt,
        dischargeSummary: isActive
          ? null
          : 'Курс лечения в дневном стационаре завершён в полном объёме. Состояние при выписке удовлетворительное.',
        recommendations: isActive
          ? null
          : 'Продолжить базовую терапию, контроль у профильного врача через 14 дней.',
        bedDailyRate: 8500,
      },
    });
    admissions.push({ id: adm.id, number: admNumber, isActive, index: i, deptId: bedRef.deptId });
  }

  // Назначения (COMPLETED, ACTIVE, CANCELLED) и исполнения (~89% выполнения плановых слотов)
  for (let i = 0; i < 15; i += 1) {
    const status =
      i < 11
        ? PrescriptionStatus.COMPLETED
        : i < 13
          ? PrescriptionStatus.ACTIVE
          : PrescriptionStatus.CANCELLED;
    // Активные назначения привязываем к активным госпитализациям
    const adm = status === PrescriptionStatus.ACTIVE ? admissions[i - 2] : admissions[i];
    const rxId = deterministicUuid(`rx-${i + 1}`);
    const doctorId = i % 2 === 0 ? doc1Id : doc2Id;
    const nurseId = [nurse1Id, nurse2Id, nurse3Id][i % 3];
    const isMultiDayCompleted = status === PrescriptionStatus.COMPLETED && i < 6;
    const start = isMultiDayCompleted
      ? daysAgo(2, 9, 0)
      : status === PrescriptionStatus.ACTIVE
        ? daysAgo(0, 9, 0)
        : daysAgo(1, 9, 0);
    const end =
      status === PrescriptionStatus.COMPLETED
        ? daysAgo(1, 9, 0)
        : status === PrescriptionStatus.CANCELLED
          ? daysAgo(1, 9, 0)
          : null;

    await prisma.prescription.upsert({
      where: { id: rxId },
      update: {
        admissionId: adm.id,
        status,
        startDate: start,
        endDate: end,
        executedAt: status === PrescriptionStatus.COMPLETED ? daysAgo(1, 10, 15) : null,
        executedById: status === PrescriptionStatus.COMPLETED ? nurseId : null,
        executedByRole: status === PrescriptionStatus.COMPLETED ? 'NURSE' : null,
      },
      create: {
        id: rxId,
        admissionId: adm.id,
        prescribedById: doctorId,
        type: i % 3 === 0 ? PrescriptionType.INFUSION : i % 3 === 1 ? PrescriptionType.MEDICATION : PrescriptionType.PROCEDURE,
        name:
          i % 3 === 0
            ? 'Натрия хлорид 0.9% + Аскорбиновая кислота'
            : i % 3 === 1
              ? 'Магния сульфат 25%'
              : 'ЭКГ-контроль',
        dosage: i % 3 === 0 ? '250 мл в/в' : i % 3 === 1 ? '5 мл в/в' : '1 процедура',
        frequencyPerDay: 1,
        scheduledTimes: ['09:00'],
        startDate: start,
        endDate: end,
        status,
        executedAt: status === PrescriptionStatus.COMPLETED ? daysAgo(1, 10, 15) : null,
        executedById: status === PrescriptionStatus.COMPLETED ? nurseId : null,
        executedByRole: status === PrescriptionStatus.COMPLETED ? 'NURSE' : null,
      },
    });

    if (status === PrescriptionStatus.COMPLETED) {
      const execDays = isMultiDayCompleted ? [2, 1] : [1];
      for (let dIdx = 0; dIdx < execDays.length; dIdx += 1) {
        const execId =
          dIdx === 0
            ? deterministicUuid(`rx-exec-${i + 1}`)
            : deterministicUuid(`rx-exec-${i + 1}-d${dIdx + 1}`);
        const execTime = daysAgo(execDays[dIdx], 10, 15);
        await prisma.prescriptionExecution.upsert({
          where: { id: execId },
          update: { executedAt: execTime },
          create: {
            id: execId,
            prescriptionId: rxId,
            executorId: nurseId,
            executorRole: 'NURSE',
            executedAt: execTime,
            status: ExecutionStatus.DONE,
            notes: 'Выполнено по листу назначений.',
          },
        });
      }
    }
  }

  // Наблюдения: по 2 замера на каждого из 12 активных пациентов (итого 24), ровно 2 с отклонениями
  for (let i = 0; i < 12; i += 1) {
    const adm = admissions[i];
    const nurseId = [nurse1Id, nurse2Id, nurse3Id][i % 3];

    for (let m = 0; m < 2; m += 1) {
      const obsId = deterministicUuid(`obs-${i + 1}-${m + 1}`);
      const isAlert1 = i === 0 && m === 1;
      const isAlert2 = i === 3 && m === 1;
      const hasAlert = isAlert1 || isAlert2;

      const temp = isAlert1 ? 38.4 : 36.5 + ((i + m) % 4) * 0.1;
      const sbp = isAlert2 ? 166 : 118 + ((i * 2 + m) % 12);
      const dbp = isAlert2 ? 98 : 76 + ((i + m) % 8);
      const hr = 68 + ((i * 3 + m * 4) % 16);
      const spo2 = 97 + (m % 2);
      const alertReasons = isAlert1
        ? ['Повышенная температура (38.4 °C)']
        : isAlert2
          ? ['Высокое САД (166 мм рт. ст.)']
          : [];

      await prisma.observation.upsert({
        where: { id: obsId },
        update: { hasAlert, alertReasons },
        create: {
          id: obsId,
          admissionId: adm.id,
          recordedById: nurseId,
          recordedAt: daysAgo(0, 9 + m * 3, (i * 5) % 50),
          temperature: Number(temp.toFixed(1)),
          systolicBp: sbp,
          diastolicBp: dbp,
          heartRate: hr,
          spo2,
          diuresisMl: 350 + i * 20,
          hasAlert,
          alertReasons,
          notes: hasAlert ? 'Требуется внимание лечащего врача.' : 'Показатели стабильны.',
        },
      });
    }
  }

  // Списания и счета (согласованные суммы в тенге ₸)
  const medNacl = catalogByCode.get('MED-NACL')!;
  const conIv = catalogByCode.get('CON-IVSET')!;
  const prcInf = catalogByCode.get('PRC-INFUSION')!;
  const srvCons = catalogByCode.get('SRV-CONSULT')!;

  // Списания для 10 выписанных случаев (13..22 -> индексы 12..21)
  for (let i = 12; i < 22; i += 1) {
    const adm = admissions[i];
    const nurseId = [nurse1Id, nurse2Id, nurse3Id][i % 3];
    const woItems = [
      { key: 'med', item: medNacl, qty: 2 },
      { key: 'con', item: conIv, qty: 1 },
      { key: 'prc', item: prcInf, qty: 1 },
      { key: 'srv', item: srvCons, qty: 1 },
    ];

    for (const w of woItems) {
      const woId = deterministicUuid(`wo-${i + 1}-${w.key}`);
      const total = Number((w.qty * w.item.unitPrice).toFixed(2));
      await prisma.materialWriteOff.upsert({
        where: { id: woId },
        update: {},
        create: {
          id: woId,
          admissionId: adm.id,
          catalogItemId: w.item.id,
          itemName: w.item.name,
          category: w.item.category,
          quantity: w.qty,
          unit: w.item.unit,
          unitPrice: w.item.unitPrice,
          totalPrice: total,
          writtenOffById: nurseId,
          writtenOffAt: daysAgo(2, 12, 0),
        },
      });
    }

    // 10 счетов (индексы 12..20 — PAID/ISSUED, индекс 21 — CANCELLED)
    const invNumber = `INV-DEMO-${String(i + 1).padStart(4, '0')}`;
    const invStatus =
      i < 18
        ? InvoiceStatus.PAID
        : i < 21
          ? InvoiceStatus.ISSUED
          : InvoiceStatus.CANCELLED;

    const bedDays = 2;
    const bedDayAmount = bedDays * 8500; // 17000
    const servicesAmount = srvCons.unitPrice; // 4500
    const proceduresAmount = prcInf.unitPrice; // 2800
    const materialsAmount = medNacl.unitPrice * 2 + conIv.unitPrice; // 900 + 600 = 1500
    const totalAmount = bedDayAmount + servicesAmount + proceduresAmount + materialsAmount;

    await prisma.invoice.upsert({
      where: { invoiceNumber: invNumber },
      update: {},
      create: {
        invoiceNumber: invNumber,
        admissionId: adm.id,
        bedDaysCount: bedDays,
        bedDayAmount,
        servicesAmount,
        proceduresAmount,
        materialsAmount,
        totalAmount,
        status: invStatus,
        issuedAt: daysAgo(1, 15, 0),
        paidAt: invStatus === InvoiceStatus.PAID ? daysAgo(1, 16, 0) : null,
      },
    });
  }

  // 5 передач смен с заполненными полями «Сдала» и «Приняла»
  const shiftSpecs = [
    { out: nurse1Id, inc: nurse2Id, type: ShiftType.DAY, days: 4, summary: 'Смена передана штатно, инфузии выполнены.' },
    { out: nurse2Id, inc: nurse3Id, type: ShiftType.EVENING, days: 3, summary: 'Контроль АД у пациента в палате 302.' },
    { out: nurse3Id, inc: nurse1Id, type: ShiftType.DAY, days: 2, summary: 'Расходники пополнены, осложнений нет.' },
    { out: nurse1Id, inc: nurse2Id, type: ShiftType.EVENING, days: 1, summary: 'Проверены аллергопробы, переданы листы назначений.' },
    { out: nurse2Id, inc: nurse3Id, type: ShiftType.DAY, days: 0, summary: 'Текущая дневная смена передана без замечаний.' },
  ];

  for (let i = 0; i < shiftSpecs.length; i += 1) {
    const sh = shiftSpecs[i];
    const shId = deterministicUuid(`shift-${i + 1}`);
    await prisma.nurseShiftHandover.upsert({
      where: { id: shId },
      update: {
        outgoingNurseId: sh.out,
        incomingNurseId: sh.inc,
      },
      create: {
        id: shId,
        departmentId: deptTherapy.id,
        shiftDate: daysAgo(sh.days, 19, 0),
        shiftType: sh.type,
        outgoingNurseId: sh.out,
        incomingNurseId: sh.inc,
        pendingPrescriptionsCount: 4,
        patientNotes: 'Особое внимание к пациентам с температурной и АД-тревогой.',
        handoverSummary: sh.summary,
        acceptedAt: daysAgo(sh.days, 19, 10),
      },
    });
  }

  console.log('Идемпотентный seed успешно завершён.');
}

main()
  .catch((error: unknown) => {
    console.error('Ошибка seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
