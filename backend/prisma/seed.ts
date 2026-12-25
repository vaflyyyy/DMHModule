import { randomBytes, scryptSync } from 'node:crypto';
import {
  BedStatus,
  BedType,
  CatalogCategory,
  Gender,
  PatientStatus,
  PrismaClient,
  WardGenderPolicy,
} from '@prisma/client';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

async function main() {
  console.log('Инициализация пилотных синтетических данных (20 коек) DCH Day Hospital...');

  const roleDefs = [
    {
      code: 'ADMIN',
      name: 'Администратор системы',
      description: 'Полный доступ к настройкам, пользователям, ролям и журналу аудита.',
      permissions: ['*'],
      isSystem: true,
    },
    {
      code: 'DOCTOR',
      name: 'Врач дневного стационара',
      description: 'Работа с пациентами, госпитализациями, назначениями и выпиской.',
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
      description: 'Управление коечным фондом, наблюдения, смены и исполнение назначений.',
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
      permissions: ['reports:read', 'audit:read', 'patients:read', 'admissions:read'],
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

  const devPassword = process.env.SEED_DEFAULT_PASSWORD ?? 'ChangeMe!Local2026';

  const adminRoleId = rolesByCode.get('ADMIN')!;
  const doctorRoleId = rolesByCode.get('DOCTOR')!;
  const nurseRoleId = rolesByCode.get('NURSE')!;
  const receptionRoleId = rolesByCode.get('RECEPTIONIST')!;

  const doctorUser = await prisma.user.upsert({
    where: { email: 'doctor.demo@dch.local' },
    update: {},
    create: {
      email: 'doctor.demo@dch.local',
      fullName: 'Демонстрационный Врач И.О.',
      position: 'Заведующий отделением дневного стационара',
      phone: '+7 (000) 000-01-01',
      passwordHash: hashPassword(devPassword),
      roleId: doctorRoleId,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin.demo@dch.local' },
    update: {},
    create: {
      email: 'admin.demo@dch.local',
      fullName: 'Демонстрационный Управляющий',
      position: 'Управляющий / системный администратор',
      passwordHash: hashPassword(devPassword),
      roleId: adminRoleId,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'nurse.demo@dch.local' },
    update: {},
    create: {
      email: 'nurse.demo@dch.local',
      fullName: 'Демонстрационная Медсестра А.В.',
      position: 'Старшая медицинская сестра',
      passwordHash: hashPassword(devPassword),
      roleId: nurseRoleId,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'reception.demo@dch.local' },
    update: {},
    create: {
      email: 'reception.demo@dch.local',
      fullName: 'Демонстрационный Регистратор Е.С.',
      position: 'Медицинский регистратор',
      passwordHash: hashPassword(devPassword),
      roleId: receptionRoleId,
      isActive: true,
    },
  });

  const deptTherapy = await prisma.department.upsert({
    where: { code: 'DS-THERAPY' },
    update: {},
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
    update: {},
    create: {
      code: 'DS-PROC',
      name: 'Процедурно-наблюдательный стационар',
      floor: 4,
      description: 'Малоинвазивные процедуры и кратковременное наблюдение.',
      isActive: true,
    },
  });

  // 5 палат по 4 койки = 20 коек для пилотного тестирования
  const wardDefs = [
    { deptId: deptTherapy.id, code: '301', name: 'Палата 301 (Инфузионная)', type: BedType.INFUSION },
    { deptId: deptTherapy.id, code: '302', name: 'Палата 302 (Терапия)', type: BedType.STANDARD },
    { deptId: deptTherapy.id, code: '303', name: 'Палата 303 (Наблюдение)', type: BedType.OBSERVATION },
    { deptId: deptProcedures.id, code: '401', name: 'Палата 401 (Процедурная)', type: BedType.INFUSION },
    { deptId: deptProcedures.id, code: '402', name: 'Палата 402 (Интенсивная)', type: BedType.INTENSIVE },
  ];

  const createdBeds = new Map<string, { id: string; wardId: string; deptId: string }>();
  for (const w of wardDefs) {
    const ward = await prisma.ward.upsert({
      where: { departmentId_code: { departmentId: w.deptId, code: w.code } },
      update: { capacity: 4 },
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
      let initialStatus: BedStatus = BedStatus.AVAILABLE;
      if (bedCode === '301-1') initialStatus = BedStatus.OCCUPIED;
      if (bedCode === '301-3') initialStatus = BedStatus.CLEANING;
      if (bedCode === '302-2') initialStatus = BedStatus.RESERVED;
      if (bedCode === '402-4') initialStatus = BedStatus.MAINTENANCE;

      const bed = await prisma.bed.upsert({
        where: { wardId_code: { wardId: ward.id, code: bedCode } },
        update: {},
        create: {
          code: bedCode,
          wardId: ward.id,
          bedType: w.type,
          status: initialStatus,
        },
      });
      createdBeds.set(bedCode, { id: bed.id, wardId: ward.id, deptId: w.deptId });
    }
  }

  // Шаблоны выписных эпикризов
  const templates = [
    {
      code: 'TPL-THERAPY',
      title: 'Стандартный терапевтический эпикриз',
      diagnosisCode: 'Z00.0',
      summaryTemplate:
        'Пациент прошёл курс терапии в условиях дневного стационара. Состояние при выписке удовлетворительное, витальные показатели стабильные.',
      recommendationsTemplate:
        'Соблюдение режима, продолжение поддерживающей терапии по назначению лечащего врача, плановый контроль через 14 дней.',
    },
    {
      code: 'TPL-INFUSION',
      title: 'Курс инфузионной терапии',
      diagnosisCode: 'E86',
      summaryTemplate:
        'Проведён полный курс инфузионной терапии без побочных реакций. Переносимость препаратов удовлетворительная.',
      recommendationsTemplate:
        'Обильный питьевой режим, контроль АД и ЧСС 2 раза в сутки, повторная консультация при необходимости.',
    },
  ];

  for (const tpl of templates) {
    await prisma.dischargeTemplate.upsert({
      where: { code: tpl.code },
      update: {},
      create: tpl,
    });
  }

  // Справочник услуг, процедур и расходников для биллинга
  const catalogItems = [
    { code: 'SRV-CONSULT', name: 'Осмотр врача дневного стационара', category: CatalogCategory.SERVICE, unit: 'усл', unitPrice: 1800 },
    { code: 'PRC-INFUSION', name: 'Постановка внутривенной капельной инфузии', category: CatalogCategory.PROCEDURE, unit: 'проц', unitPrice: 950 },
    { code: 'PRC-ECG', name: 'ЭКГ в покое (12 отведений)', category: CatalogCategory.PROCEDURE, unit: 'проц', unitPrice: 1200 },
    { code: 'MED-NACL', name: 'Натрия хлорид 0.9% 250 мл', category: CatalogCategory.MEDICATION, unit: 'фл', unitPrice: 180 },
    { code: 'CON-IVSET', name: 'Система для инфузий стерильная + катетер', category: CatalogCategory.CONSUMABLE, unit: 'компл', unitPrice: 240 },
  ];

  for (const item of catalogItems) {
    await prisma.serviceCatalogItem.upsert({
      where: { code: item.code },
      update: {},
      create: item,
    });
  }

  // Синтетические обезличенные пациенты
  const demoPatient1 = await prisma.patient.upsert({
    where: { medicalCardNo: 'DEMO-DS-0001' },
    update: {},
    create: {
      medicalCardNo: 'DEMO-DS-0001',
      lastName: 'Тестовый',
      firstName: 'Пациент',
      middleName: 'Первый',
      birthDate: new Date('1985-04-12'),
      gender: Gender.MALE,
      phone: '+7 (000) 100-00-01',
      bloodGroup: 'A(II) Rh+',
      allergies: 'Не выявлено (тестовая запись)',
      status: PatientStatus.IN_TREATMENT,
    },
  });

  await prisma.patient.upsert({
    where: { medicalCardNo: 'DEMO-DS-0002' },
    update: {},
    create: {
      medicalCardNo: 'DEMO-DS-0002',
      lastName: 'Учебная',
      firstName: 'Пациентка',
      middleName: 'Вторая',
      birthDate: new Date('1979-09-21'),
      gender: Gender.FEMALE,
      phone: '+7 (000) 100-00-02',
      bloodGroup: 'O(I) Rh+',
      allergies: 'Пенициллин (тестовая запись)',
      status: PatientStatus.ACTIVE,
    },
  });

  const bed3011 = createdBeds.get('301-1');
  if (bed3011) {
    await prisma.admission.upsert({
      where: { admissionNumber: 'ADM-DEMO-2026-0001' },
      update: {},
      create: {
        admissionNumber: 'ADM-DEMO-2026-0001',
        patientId: demoPatient1.id,
        departmentId: bed3011.deptId,
        wardId: bed3011.wardId,
        bedId: bed3011.id,
        attendingDoctorId: doctorUser.id,
        diagnosisCode: 'Z00.0',
        diagnosisText: 'Общий медицинский осмотр (синтетический пример)',
        treatmentPlan: 'Курс инфузионной терапии и динамическое наблюдение.',
        status: 'ACTIVE',
        notes: 'Тестовая запись для пилотной проверки (20 коек).',
      },
    });
  }

  console.log('Пилотные данные (20 коек, шаблоны, каталог услуг, роли) подготовлены.');
}

main()
  .catch((error: unknown) => {
    console.error('Ошибка seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
