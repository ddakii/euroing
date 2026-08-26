import {
  PrismaClient,
  Role,
  EmployeeStatus,
  AttendanceStatus,
  TimeOffType,
  ApprovalStatus,
  GeneralRequestType,
  GeneralRequestStatus,
  Priority,
  PaymentStatus,
  InventoryTxnType,
  VehicleStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
const DEMO_PASSWORD = "EuroingDemo2026!";

const FIRST = [
  "Arben", "Besnik", "Dritan", "Elton", "Fatmir", "Genti", "Ilir", "Kushtrim", "Luan", "Mentor",
  "Naim", "Petrit", "Qendrim", "Rron", "Shkelzen", "Taulant", "Valon", "Agron", "Bekim", "Dardan",
  "Endrit", "Fatos", "Granit", "Hysen", "Ismet", "Jetmir", "Kastriot", "Liridon", "Muhamet", "Nexhat",
  "Osman", "Përparim", "Ramadan", "Sami", "Tonin", "Vedat", "Alban", "Blerim", "Artan", "Florim",
  "Gazmend", "Haxhi", "Burim", "Fitim", "Mergim",
];
const LAST = [
  "Krasniqi", "Gashi", "Berisha", "Morina", "Hoxha", "Shala", "Bytyqi", "Kastrati", "Rama", "Aliu",
  "Hasani", "Bajrami", "Mustafa", "Sadiku", "Ahmeti",
];

function pick<T>(arr: T[], i: number) {
  return arr[i % arr.length];
}

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  await db.jobRun.deleteMany();
  await db.auditLog.deleteMany();
  await db.notification.deleteMany();
  await db.announcementView.deleteMany();
  await db.announcement.deleteMany();
  await db.message.deleteMany();
  await db.conversationParticipant.deleteMany();
  await db.conversation.deleteMany();
  await db.requestEvent.deleteMany();
  await db.generalRequest.deleteMany();
  await db.timeOffRequest.deleteMany();
  await db.timeOffBalance.deleteMany();
  await db.attendance.deleteMany();
  await db.payment.deleteMany();
  await db.equipmentAssignment.deleteMany();
  await db.inventoryTransaction.deleteMany();
  await db.inventoryItem.deleteMany();
  await db.vehicleAssignment.deleteMany();
  await db.vehicleMaintenance.deleteMany();
  await db.vehicleDocument.deleteMany();
  await db.document.deleteMany();
  await db.vehicle.deleteMany();
  await db.passwordResetToken.deleteMany();
  await db.session.deleteMany();
  await db.employee.deleteMany();
  await db.user.deleteMany();
  await db.department.deleteMany();
  await db.company.deleteMany();

  const company = await db.company.create({
    data: {
      name: "EUROING",
      slug: "euroing",
      address: "Rruga e Ndërtimit 42, Prishtinë",
      phone: "+383 38 555 200",
      email: "info@euroing.local",
      timezone: "Europe/Tirane",
      currency: "EUR",
      dateFormat: "dd.MM.yyyy",
      vacationAllowanceDays: 20,
      vehicleWarningDays: [30, 14, 7, 1],
      logoUrl: "/euroing-logo-teal.png",
    },
  });

  const deptNames = ["Ndërtim", "Elektrike", "Mekanike", "Administratë", "Magazinë", "Transport"];
  const departments = await Promise.all(
    deptNames.map((name) => db.department.create({ data: { companyId: company.id, name } })),
  );

  const people: {
    email: string;
    role: Role;
    first: string;
    last: string;
    position: string;
    dept: number;
    status?: EmployeeStatus;
    managerIndex?: number;
  }[] = [
    { email: "admin@demo-company.com", role: "SUPER_ADMIN", first: "Arta", last: "Krasniqi", position: "Drejtore e përgjithshme", dept: 3 },
    { email: "manager@demo-company.com", role: "MANAGER", first: "Besnik", last: "Gashi", position: "Menaxher ndërtimi", dept: 0 },
    { email: "employee@demo-company.com", role: "EMPLOYEE", first: "Dritan", last: "Berisha", position: "Punëtor ndërtimi", dept: 0, managerIndex: 1 },
  ];

  const managerSlots = [
    { first: "Elton", last: "Morina", position: "Menaxher elektrik", dept: 1 },
    { first: "Fatmir", last: "Hoxha", position: "Menaxher mekanik", dept: 2 },
    { first: "Gentiana", last: "Shala", position: "Menaxhere administrate", dept: 3 },
    { first: "Ilir", last: "Bytyqi", position: "Menaxher transporti", dept: 5 },
  ];
  for (const m of managerSlots) {
    people.push({
      email: `${m.first.toLowerCase()}.${m.last.toLowerCase()}@euroing.local`,
      role: "MANAGER",
      first: m.first,
      last: m.last,
      position: m.position,
      dept: m.dept,
    });
  }

  const positions = [
    { position: "Punëtor ndërtimi", dept: 0 },
    { position: "Mjeshtër", dept: 0 },
    { position: "Inxhinier ndërtimi", dept: 0 },
    { position: "Elektricist", dept: 1 },
    { position: "Mekanik", dept: 2 },
    { position: "Magazinier", dept: 4 },
    { position: "Shofer", dept: 5 },
    { position: "Teknik sigurie", dept: 0 },
  ];

  let i = 0;
  while (people.length < 50) {
    const first = pick(FIRST, i + 7);
    const last = pick(LAST, i + 3);
    const job = pick(positions, i);
    const managerIndex = job.dept === 1 ? 3 : job.dept === 2 ? 4 : job.dept === 3 ? 5 : job.dept === 5 ? 6 : 1;
    people.push({
      email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@euroing.local`,
      role: "EMPLOYEE",
      first,
      last,
      position: job.position,
      dept: job.dept,
      managerIndex,
      status: i % 17 === 0 ? "ON_LEAVE" : "ACTIVE",
    });
    i += 1;
  }

  const employees = [];
  for (const [index, person] of people.entries()) {
    const user = await db.user.create({
      data: {
        companyId: company.id,
        email: person.email,
        passwordHash,
        role: person.role,
      },
    });
    const employee = await db.employee.create({
      data: {
        companyId: company.id,
        userId: user.id,
        employeeNumber: `PUN-${String(index + 1).padStart(3, "0")}`,
        firstName: person.first,
        lastName: person.last,
        phone: `+383 44 ${100 + index}${200 + index}`.slice(0, 15),
        position: person.position,
        departmentId: departments[person.dept].id,
        hireDate: new Date(Date.UTC(2018 + (index % 7), index % 12, 5 + (index % 20))),
        status: person.status ?? "ACTIVE",
        address: `Lagjja ${1 + (index % 8)}, Prishtinë`,
        emergencyContactName: "Familja",
        emergencyContactPhone: "+383 44 100 200",
      },
    });
    employees.push({ ...employee, userId: user.id, role: person.role, managerIndex: person.managerIndex });
  }

  for (const emp of employees) {
    if (emp.managerIndex !== undefined) {
      await db.employee.update({
        where: { id: emp.id },
        data: { managerId: employees[emp.managerIndex].id },
      });
    }
  }

  const year = 2026;
  for (const emp of employees) {
    const used = emp.status === "ON_LEAVE" ? 8 : emp.role === "EMPLOYEE" ? 4 + (emp.employeeNumber.charCodeAt(4) % 6) : 3;
    await db.timeOffBalance.create({
      data: {
        companyId: company.id,
        employeeId: emp.id,
        year,
        type: "VACATION",
        allowance: 20,
        used,
      },
    });
  }

  const today = new Date("2026-08-18T00:00:00Z");
  const attendanceRows = [];
  for (let d = 0; d < 20; d++) {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - d);
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue;
    for (const emp of employees) {
      let status: AttendanceStatus = "PRESENT";
      if (emp.status === "ON_LEAVE") status = "VACATION";
      else if (d % 11 === emp.employeeNumber.charCodeAt(5) % 11) status = "LATE";
      else if (d % 19 === 0 && emp.role === "EMPLOYEE") status = "ABSENT";
      attendanceRows.push({
        companyId: company.id,
        employeeId: emp.id,
        date,
        status,
        clockIn: status === "PRESENT" || status === "LATE" ? new Date(date.getTime() + 7 * 3600_000) : null,
        clockOut: status === "PRESENT" || status === "LATE" ? new Date(date.getTime() + 16 * 3600_000) : null,
        totalMinutes: status === "PRESENT" ? 480 : status === "LATE" ? 450 : null,
      });
    }
  }
  await db.attendance.createMany({ data: attendanceRows });

  const paymentRows = [];
  for (const emp of employees) {
    for (let m = 0; m < 6; m++) {
      const paymentDate = new Date(Date.UTC(2026, 1 + m, 28));
      const gross = 180000 + (emp.role === "MANAGER" ? 80000 : 0) + (emp.role === "SUPER_ADMIN" ? 150000 : 0);
      const deduction = Math.round(gross * 0.12);
      paymentRows.push({
        companyId: company.id,
        employeeId: emp.id,
        payPeriod: `${String(m + 2).padStart(2, "0")}/2026`,
        paymentDate,
        grossCents: gross,
        deductionCents: deduction,
        netCents: gross - deduction,
        status: PaymentStatus.PAID,
        reference: `PAY-2026-${m + 2}-${emp.employeeNumber}`,
      });
    }
  }
  await db.payment.createMany({ data: paymentRows });

  const pendingLeave = employees.filter((e) => e.role === "EMPLOYEE").slice(0, 6);
  for (const emp of pendingLeave) {
    await db.timeOffRequest.create({
      data: {
        companyId: company.id,
        employeeId: emp.id,
        type: TimeOffType.VACATION,
        startDate: new Date("2026-09-01"),
        endDate: new Date("2026-09-05"),
        days: 5,
        reason: "Pushime familjare",
        status: ApprovalStatus.PENDING,
      },
    });
  }

  const inventoryDefs = [
    ["HEL-001", "Helmetë sigurie", "PPE", 8, 10, 2500],
    ["GLV-001", "Doreza pune", "PPE", 40, 20, 400],
    ["BOT-001", "Çizme pune", "PPE", 12, 15, 4500],
    ["VST-001", "Jelek reflektues", "PPE", 6, 12, 1200],
    ["GLS-001", "Syze mbrojtëse", "PPE", 18, 10, 800],
    ["DRL-001", "Stërvitje elektrike", "Vegla", 4, 3, 12000],
    ["SAW-001", "Sharrë rrethore", "Vegla", 3, 2, 18000],
    ["HAM-001", "çekiç", "Vegla", 25, 8, 1500],
    ["WRN-001", "Çelës", "Vegla", 16, 6, 900],
    ["CEM-001", "Çimento 25kg", "Materiale", 80, 40, 700],
    ["BRK-001", "Tulla", "Materiale", 1200, 400, 35],
    ["SND-001", "Rërë (ton)", "Materiale", 14, 8, 3500],
    ["STL-001", "Hekur armature", "Materiale", 9, 10, 8500],
    ["WD-001", "Dërrasa", "Materiale", 60, 20, 1200],
    ["PNT-001", "Bojë e jashtme", "Materiale", 22, 10, 1800],
    ["CBL-001", "Kabllo elektrike", "Elektrike", 11, 8, 2200],
    ["SWT-001", "Çelësa dritash", "Elektrike", 30, 15, 350],
    ["PIP-001", "Tuba PVC", "Mekanike", 45, 20, 600],
    ["EXT-001", "Zjarrfikës", "Siguri", 7, 8, 5500],
    ["LAD-001", "Shkallë alumini", "Vegla", 5, 3, 9000],
    ["GEN-001", "Gjenerator", "Pajisje", 2, 1, 85000],
    ["CMP-001", "Kompresor", "Pajisje", 2, 1, 42000],
    ["MSK-001", "Maska pluhuri", "PPE", 50, 25, 150],
    ["CON-001", "Konus trafiku", "Siguri", 18, 10, 700],
    ["TAP-001", "Shirit sinjalizues", "Siguri", 9, 12, 250],
    ["SCR-001", "Vidha kuti", "Vegla", 70, 20, 400],
    ["OIL-001", "Vaj motori", "Mirëmbajtje", 10, 6, 1600],
    ["TIR-001", "Goma rezervë", "Transport", 6, 4, 12000],
    ["JAK-001", "Krik", "Transport", 3, 2, 7500],
    ["KIT-001", "Kuti e parë ndihme", "Siguri", 8, 6, 2800],
    ["RAD-001", "Radio dore", "Komunikim", 12, 8, 4500],
    ["LGT-001", "Fener pune", "Pajisje", 9, 6, 3200],
  ] as const;

  const items = [];
  for (const [itemNumber, name, category, quantity, minimumQuantity, costCents] of inventoryDefs) {
    const item = await db.inventoryItem.create({
      data: {
        companyId: company.id,
        itemNumber,
        name,
        category,
        quantity,
        minimumQuantity,
        costCents,
        unit: "copë",
        location: "Magazinë qendrore",
        supplier: "Furnizuesi Ballkan",
      },
    });
    items.push(item);
    await db.inventoryTransaction.create({
      data: {
        companyId: company.id,
        itemId: item.id,
        type: InventoryTxnType.STOCK_IN,
        quantityChange: quantity,
        previousQty: 0,
        newQty: quantity,
        reason: "Stoku fillestar",
        actorUserId: employees[0].userId,
      },
    });
  }

  for (const emp of employees.slice(2, 10)) {
    await db.equipmentAssignment.create({
      data: {
        companyId: company.id,
        itemId: items[0].id,
        employeeId: emp.id,
        quantity: 1,
        notes: "Helmetë e caktuar në terren",
      },
    });
  }

  const requestTypes: GeneralRequestType[] = ["INVENTORY", "EQUIPMENT", "SCHEDULE", "PAYMENT_QUESTION", "MAINTENANCE"];
  for (let r = 0; r < 10; r++) {
    const emp = employees[2 + (r % 12)];
    const req = await db.generalRequest.create({
      data: {
        companyId: company.id,
        employeeId: emp.id,
        type: requestTypes[r % requestTypes.length],
        title: r % 2 === 0 ? "Kërkesë për pajisje mbrojtëse" : "Pyetje për orarin e turnit",
        description: "Ju lutem shqyrtoni këtë kërkesë sa më shpejt.",
        priority: r < 3 ? Priority.HIGH : Priority.MEDIUM,
        status: r < 5 ? GeneralRequestStatus.OPEN : GeneralRequestStatus.IN_REVIEW,
        inventoryItemId: r % 2 === 0 ? items[0].id : null,
        quantity: r % 2 === 0 ? 2 : null,
      },
    });
    await db.requestEvent.create({
      data: { requestId: req.id, actorId: emp.userId, action: "submitted", note: "Kërkesa u dërgua" },
    });
  }

  const vehiclesSpec = [
    ["V-001", "Ford", "Transit", 2021, "01-111-AB"],
    ["V-002", "Mercedes", "Sprinter", 2020, "01-222-CD"],
    ["V-003", "Iveco", "Daily", 2019, "01-333-EF"],
    ["V-004", "Toyota", "Hilux", 2022, "01-444-GH"],
    ["V-005", "Volkswagen", "Crafter", 2021, "01-555-IJ"],
    ["V-006", "Renault", "Master", 2018, "01-666-KL"],
    ["V-007", "Peugeot", "Boxer", 2020, "01-777-MN"],
    ["V-008", "Fiat", "Ducato", 2019, "01-888-OP"],
    ["V-009", "Ford", "Ranger", 2023, "01-999-QR"],
    ["V-010", "Nissan", "Navara", 2021, "01-101-ST"],
    ["V-011", "Isuzu", "D-Max", 2020, "01-202-UV"],
    ["V-012", "Mercedes", "Actros", 2018, "01-303-WX"],
    ["V-013", "MAN", "TGL", 2017, "01-404-YZ"],
    ["V-014", "Volvo", "FL", 2019, "01-505-AA"],
    ["V-015", "Citroën", "Jumper", 2022, "01-606-BB"],
    ["V-016", "Opel", "Movano", 2021, "01-707-CC"],
    ["V-017", "Ford", "Transit", 2016, "01-808-DD"],
    ["V-018", "Toyota", "Proace", 2023, "01-909-EE"],
    ["V-019", "Hyundai", "H350", 2020, "01-110-FF"],
    ["V-020", "Mitsubishi", "L200", 2019, "01-220-GG"],
  ] as const;

  const vehicles = [];
  for (const [i, spec] of vehiclesSpec.entries()) {
    const registrationExpiresAt = new Date(today);
    registrationExpiresAt.setUTCDate(today.getUTCDate() + (i === 0 ? 6 : i === 1 ? 13 : i === 2 ? 28 : 80 + i));
    const insuranceExpiresAt = new Date(today);
    insuranceExpiresAt.setUTCDate(today.getUTCDate() + (i === 3 ? -2 : 40 + i));
    const inspectionExpiresAt = new Date(today);
    inspectionExpiresAt.setUTCDate(today.getUTCDate() + (i === 4 ? 1 : 60 + i));
    const vehicle = await db.vehicle.create({
      data: {
        companyId: company.id,
        vehicleNumber: spec[0],
        make: spec[1],
        model: spec[2],
        year: spec[3],
        licensePlate: spec[4],
        vin: `VINEUROING${String(i + 1).padStart(6, "0")}`,
        color: i % 2 === 0 ? "E bardhë" : "Gri",
        mileage: 40000 + i * 3500,
        departmentId: departments[i % 2 === 0 ? 5 : 0].id,
        status: i === 17 ? VehicleStatus.MAINTENANCE : VehicleStatus.ACTIVE,
        purchaseDate: new Date(Date.UTC(spec[3], 3, 10)),
        registrationExpiresAt,
        insuranceExpiresAt,
        inspectionExpiresAt,
      },
    });
    vehicles.push(vehicle);
    await db.vehicleMaintenance.create({
      data: {
        companyId: company.id,
        vehicleId: vehicle.id,
        serviceDate: new Date("2026-06-10"),
        mileage: 38000 + i * 3000,
        serviceType: i % 3 === 0 ? "Ndryshim vaji" : "Mirëmbajtje e përgjithshme",
        costCents: 8000 + i * 500,
        vendor: "Servis Auto Prishtina",
        nextServiceDate: new Date(i === 5 ? "2026-08-10" : "2026-10-10"),
        nextServiceMileage: 50000 + i * 3000,
      },
    });
    if (i < 8) {
      await db.vehicleAssignment.create({
        data: {
          companyId: company.id,
          vehicleId: vehicle.id,
          employeeId: employees[2 + i].id,
          startDate: new Date("2026-01-15"),
        },
      });
    }
  }

  const admin = employees[0];
  const manager = employees[1];
  const worker = employees[2];

  await db.announcement.createMany({
    data: [
      {
        companyId: company.id,
        authorId: admin.userId,
        title: "Rregullat e reja të sigurisë në kantier",
        message: "Helmetat janë të detyrueshme në të gjitha kantieret nga data 20 gusht.",
        audience: "EVERYONE",
        priority: "HIGH",
      },
      {
        companyId: company.id,
        authorId: manager.userId,
        title: "Turni i shtunës",
        message: "Ekipi i ndërtimit do të punojë të shtunën, 22 gusht, deri në orën 13:00.",
        audience: "DEPARTMENT",
        departmentId: departments[0].id,
        priority: "MEDIUM",
      },
    ],
  });

  const conversation = await db.conversation.create({
    data: {
      companyId: company.id,
      subject: "Orari i kantierit",
      participants: {
        create: [{ userId: manager.userId }, { userId: worker.userId }],
      },
      messages: {
        create: [
          { senderId: worker.userId, body: "Përshëndetje, a mund ta konfirmojmë orarin e nesërm?" },
          { senderId: manager.userId, body: "Po, fillojmë në orën 07:30 te kantieri në Fushë Kosovë." },
        ],
      },
    },
  });

  await db.notification.createMany({
    data: [
      {
        companyId: company.id,
        userId: manager.userId,
        type: "VACATION_APPROVAL",
        priority: "HIGH",
        title: "Kërkesë lejeje në pritje",
        body: "Dritan Berisha ka kërkuar 5 ditë pushime.",
        link: "/time-off",
        dedupeKey: "seed-leave-1",
      },
      {
        companyId: company.id,
        userId: worker.userId,
        type: "ANNOUNCEMENT",
        priority: "MEDIUM",
        title: "Njoftim i ri i kompanisë",
        body: "Rregullat e reja të sigurisë në kantier.",
        link: "/",
        dedupeKey: "seed-ann-1",
      },
      {
        companyId: company.id,
        userId: admin.userId,
        type: "INVENTORY_LOW_STOCK",
        priority: "HIGH",
        title: "Stok i ulët",
        body: "Disa artikuj të inventarit janë nën minimum.",
        link: "/inventory",
        dedupeKey: "seed-stock-1",
      },
    ],
  });

  await db.auditLog.create({
    data: {
      companyId: company.id,
      userId: admin.userId,
      action: "seed.completed",
      entity: "Company",
      entityId: company.id,
      metadata: { employees: 50, vehicles: 20, conversationId: conversation.id },
    },
  });

  console.log("Seed OK");
  console.log("Demo llogaritë (vetëm zhvillim):");
  console.log("  admin@demo-company.com / EuroingDemo2026!");
  console.log("  manager@demo-company.com / EuroingDemo2026!");
  console.log("  employee@demo-company.com / EuroingDemo2026!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
