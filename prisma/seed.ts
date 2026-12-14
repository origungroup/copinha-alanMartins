/**
 * Seed de desenvolvimento.
 * - Faixas (globais), 1 evento publicado, categorias de idade e faixas de peso do evento
 * - ~40 atletas fictícios (CPFs válidos, gerados) com inscrições confirmadas/pendentes
 * - 1 administrador a partir de SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
 *
 * Idempotente para faixas e admin (upsert). Evento, atletas e inscrições de exemplo
 * são recriados a cada execução.
 */
import { BeltAudience, PaymentStatus, PrismaClient, RegistrationStatus, Sex } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { buildCpf } from "../src/lib/cpf";
import { suggestAgeCategory } from "../src/server/services/age-category";
import { buildWeightClassName } from "../src/server/services/weight-class";
import { PRIVACY_VERSION, TERMS_VERSION } from "../src/config/legal";

const db = new PrismaClient();

// PRNG determinístico (mulberry32) para o seed gerar sempre os mesmos dados.
function createRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = createRandom(20270314);
function pick<T>(items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error("Lista vazia.");
  return item;
}
function randomInt(min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

// -----------------------------------------------------------------------------
// Faixas
// -----------------------------------------------------------------------------
const BELTS: ReadonlyArray<{ name: string; audience: BeltAudience }> = [
  { name: "Branca", audience: BeltAudience.AMBOS },
  { name: "Cinza/Branca", audience: BeltAudience.INFANTIL },
  { name: "Cinza", audience: BeltAudience.INFANTIL },
  { name: "Cinza/Preta", audience: BeltAudience.INFANTIL },
  { name: "Amarela/Branca", audience: BeltAudience.INFANTIL },
  { name: "Amarela", audience: BeltAudience.INFANTIL },
  { name: "Amarela/Preta", audience: BeltAudience.INFANTIL },
  { name: "Laranja/Branca", audience: BeltAudience.INFANTIL },
  { name: "Laranja", audience: BeltAudience.INFANTIL },
  { name: "Laranja/Preta", audience: BeltAudience.INFANTIL },
  { name: "Verde/Branca", audience: BeltAudience.INFANTIL },
  { name: "Verde", audience: BeltAudience.INFANTIL },
  { name: "Verde/Preta", audience: BeltAudience.INFANTIL },
  { name: "Azul", audience: BeltAudience.ADULTO },
  { name: "Roxa", audience: BeltAudience.ADULTO },
  { name: "Marrom", audience: BeltAudience.ADULTO },
  { name: "Preta", audience: BeltAudience.ADULTO },
];

// -----------------------------------------------------------------------------
// Categorias de idade e pesos (exemplo — o admin edita por evento)
// Pesos: lista de limites superiores; o último `null` = "Acima de ...".
// -----------------------------------------------------------------------------
interface AgeCategorySeed {
  name: string;
  minAge: number;
  maxAge: number;
  weights: Record<Sex, ReadonlyArray<number | null>>;
}

const KIDS_SMALL = [18, 21, 24, 27, 30, null];
const AGE_CATEGORIES: readonly AgeCategorySeed[] = [
  { name: "Pré-Mirim (4/5 anos)", minAge: 4, maxAge: 5, weights: { MASCULINO: KIDS_SMALL, FEMININO: KIDS_SMALL } },
  { name: "Mirim (6/7 anos)", minAge: 6, maxAge: 7, weights: { MASCULINO: [21, 24, 27, 30, 34, null], FEMININO: [21, 24, 27, 30, 34, null] } },
  { name: "Infantil (8/9 anos)", minAge: 8, maxAge: 9, weights: { MASCULINO: [24, 27, 30, 34, 38, 42, null], FEMININO: [24, 27, 30, 34, 38, 42, null] } },
  { name: "Infanto-Juvenil (10/12 anos)", minAge: 10, maxAge: 12, weights: { MASCULINO: [30, 34, 38, 42, 46, 50, 55, null], FEMININO: [30, 34, 38, 42, 46, 50, null] } },
  { name: "Juvenil (13/15 anos)", minAge: 13, maxAge: 15, weights: { MASCULINO: [40, 45, 50, 55, 60, 66, 72, null], FEMININO: [38, 42, 46, 50, 55, 60, null] } },
  { name: "Juvenil (16/17 anos)", minAge: 16, maxAge: 17, weights: { MASCULINO: [53.5, 58.5, 64, 69, 74, 79.3, 84.3, null], FEMININO: [44.3, 48.3, 52.5, 56.5, 60.5, 65, null] } },
  { name: "Adulto (18/29 anos)", minAge: 18, maxAge: 29, weights: { MASCULINO: [57.5, 64, 70, 76, 82.3, 88.3, 94.3, 100.5, null], FEMININO: [48.5, 53.5, 58.5, 64, 69, 74, 79.3, null] } },
  { name: "Master (30+ anos)", minAge: 30, maxAge: 99, weights: { MASCULINO: [57.5, 64, 70, 76, 82.3, 88.3, 94.3, 100.5, null], FEMININO: [48.5, 53.5, 58.5, 64, 69, 74, 79.3, null] } },
];

// -----------------------------------------------------------------------------
// Atletas fictícios
// -----------------------------------------------------------------------------
const MALE_NAMES = ["Arthur", "Miguel", "Davi", "Gabriel", "Heitor", "Bernardo", "Théo", "Lucas", "Pedro", "João", "Rafael", "Enzo", "Lorenzo", "Matheus", "Benício", "Samuel"];
const FEMALE_NAMES = ["Helena", "Alice", "Laura", "Maria", "Valentina", "Sophia", "Isabella", "Manuela", "Júlia", "Lívia", "Cecília", "Beatriz", "Lorena", "Giovanna"];
const SURNAMES = ["Silva", "Santos", "Oliveira", "Souza", "Lima", "Pereira", "Ferreira", "Costa", "Rodrigues", "Almeida", "Nascimento", "Araújo", "Carvalho", "Gomes", "Martins", "Ribeiro"];
const TEAMS = ["Alliance", "Gracie Barra", "Checkmat", "Nova União", "GF Team", "Atos", "Equipe Alan Martins", "Dream Art"];
const CITIES: ReadonlyArray<{ city: string; state: string; ddd: string }> = [
  { city: "São Paulo", state: "SP", ddd: "11" },
  { city: "Campinas", state: "SP", ddd: "19" },
  { city: "Rio de Janeiro", state: "RJ", ddd: "21" },
  { city: "Belo Horizonte", state: "MG", ddd: "31" },
  { city: "Curitiba", state: "PR", ddd: "41" },
];

const ATHLETE_COUNT = 40;
const EVENT_SLUG = "copinha-alan-martins-2027";
const EVENT_DATE = new Date("2027-03-14T12:00:00.000Z");


async function seedBelts() {
  for (const [index, belt] of BELTS.entries()) {
    await db.belt.upsert({
      where: { name: belt.name },
      update: { audience: belt.audience, displayOrder: index + 1 },
      create: { name: belt.name, audience: belt.audience, displayOrder: index + 1 },
    });
  }
  // Só as faixas oficiais do seed (ignora faixas criadas manualmente ou por testes).
  return db.belt.findMany({ where: { name: { in: BELTS.map((b) => b.name) } }, orderBy: { displayOrder: "asc" } });
}

async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME?.trim() || "Administrador";
  if (!email || !password) {
    throw new Error("Defina SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD no .env antes de rodar o seed.");
  }
  const passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  await db.adminUser.upsert({
    where: { email },
    update: { name, passwordHash, active: true },
    create: { email, name, passwordHash },
  });
  return email;
}

async function resetSampleData() {
  const existing = await db.event.findUnique({ where: { slug: EVENT_SLUG }, select: { id: true } });
  if (existing) {
    await db.payment.deleteMany({ where: { registration: { eventId: existing.id } } });
    await db.registration.deleteMany({ where: { eventId: existing.id } });
    await db.division.deleteMany({ where: { eventId: existing.id } });
  }
  // Eventos criados pelos testes E2E (slug "e2e-…").
  const e2eEvents = { slug: { startsWith: "e2e-" } };
  await db.payment.deleteMany({ where: { registration: { event: e2eEvents } } });
  await db.registration.deleteMany({ where: { event: e2eEvents } });
  await db.division.deleteMany({ where: { event: e2eEvents } });
  await db.event.deleteMany({ where: e2eEvents });

  // Atletas de exemplo são identificados pelo domínio de e-mail fictício.
  await db.athlete.deleteMany({ where: { email: { endsWith: "@exemplo.com.br" } } });
  if (existing) await db.event.delete({ where: { id: existing.id } });

  // Faixas e administradores criados pelos testes E2E.
  await db.belt.deleteMany({ where: { name: { startsWith: "E2E " }, athletes: { none: {} }, divisions: { none: {} } } });
  await db.adminUser.deleteMany({ where: { email: { startsWith: "e2e-" } } });
}

async function seedEvent() {
  const event = await db.event.create({
    data: {
      name: "Copinha Alan Martins 2027",
      slug: EVENT_SLUG,
      location: "Ginásio Municipal — São Paulo/SP",
      eventDate: EVENT_DATE,
      registrationOpensAt: new Date("2026-11-01T03:00:00.000Z"),
      registrationClosesAt: new Date("2027-03-07T02:59:59.000Z"), // 06/03/2027 23:59:59 (Brasília)
      status: "PUBLISHED",
      registrationsEnabled: true,
      priceCents: 8000,
      offersAbsolute: true,
      absolutePriceCents: 4000,
      pixKey: "pix@exemplo.com.br",
      pixMerchantName: "COPINHA ALAN MARTINS",
      pixMerchantCity: "SAO PAULO",
    },
  });

  for (const [ageIndex, category] of AGE_CATEGORIES.entries()) {
    const ageCategory = await db.ageCategory.create({
      data: {
        eventId: event.id,
        name: category.name,
        minAge: category.minAge,
        maxAge: category.maxAge,
        displayOrder: ageIndex + 1,
      },
    });

    for (const sex of [Sex.MASCULINO, Sex.FEMININO]) {
      const limits = category.weights[sex];
      let previous: number | null = null;
      for (const [weightIndex, maxKg] of limits.entries()) {
        await db.weightClass.create({
          data: {
            eventId: event.id,
            ageCategoryId: ageCategory.id,
            sex,
            name: buildWeightClassName(previous, maxKg),
            minKg: previous,
            maxKg,
            displayOrder: weightIndex + 1,
          },
        });
        previous = maxKg;
      }
    }
  }

  return db.event.findUniqueOrThrow({
    where: { id: event.id },
    include: {
      ageCategories: { orderBy: { displayOrder: "asc" } },
      weightClasses: { orderBy: { displayOrder: "asc" } },
    },
  });
}

async function seedAthletesAndRegistrations(
  event: Awaited<ReturnType<typeof seedEvent>>,
  belts: Awaited<ReturnType<typeof seedBelts>>,
) {
  const kidsBelts = belts.filter((b) => b.audience !== BeltAudience.ADULTO);
  const adultBelts = belts.filter((b) => b.audience !== BeltAudience.INFANTIL);
  const usedCpfs = new Set<string>();
  let sequence = 0;

  for (let i = 0; i < ATHLETE_COUNT; i++) {
    const sex = random() < 0.65 ? Sex.MASCULINO : Sex.FEMININO;
    const firstName = pick(sex === Sex.MASCULINO ? MALE_NAMES : FEMALE_NAMES);
    const fullName = `${firstName} ${pick(SURNAMES)} ${pick(SURNAMES)}`;

    // Maioria infantil (perfil de "copinha"), alguns adultos.
    const age = random() < 0.8 ? randomInt(4, 15) : randomInt(16, 40);
    const birthYear = EVENT_DATE.getUTCFullYear() - age;
    const birthDate = new Date(Date.UTC(birthYear, randomInt(0, 11), randomInt(1, 28)));

    let cpf: string;
    do {
      cpf = buildCpf(String(randomInt(100_000_000, 999_999_999)));
    } while (usedCpfs.has(cpf));
    usedCpfs.add(cpf);

    const place = pick(CITIES);
    const phone = `${place.ddd}9${randomInt(10_000_000, 99_999_999)}`;
    const belt = pick(age >= 16 ? adultBelts : kidsBelts);
    const team = pick(TEAMS);

    const ageCategory = suggestAgeCategory(birthDate, event.eventDate, event.ageCategories);
    if (!ageCategory) throw new Error(`Sem categoria de idade para ${age} anos.`);
    const compatibleWeights = event.weightClasses.filter(
      (w) => w.sex === sex && w.ageCategoryId === ageCategory.id,
    );
    // Concentra atletas nas primeiras faixas de peso para formar grupos com 2+ atletas.
    const weightClass =
      compatibleWeights[Math.min(Math.floor(random() * 3), compatibleWeights.length - 1)];
    if (!weightClass) throw new Error(`Sem faixa de peso para ${ageCategory.name}.`);

    const athlete = await db.athlete.create({
      data: {
        cpf,
        fullName,
        email: `atleta${i + 1}@exemplo.com.br`,
        phone,
        city: place.city,
        state: place.state,
        birthDate,
        sex,
        team,
        beltId: belt.id,
        currentWeightClassId: weightClass.id,
        consents: {
          create: {
            termsVersion: TERMS_VERSION,
            privacyVersion: PRIVACY_VERSION,
            // Menores precisam de responsável com nome completo e CPF válido (mesma regra do cadastro).
            guardianName: age < 18 ? `${pick(FEMALE_NAMES)} ${pick(SURNAMES)} ${pick(SURNAMES)}` : null,
            guardianCpf: age < 18 ? buildCpf(String(randomInt(100_000_000, 999_999_999))) : null,
          },
        },
      },
    });

    // ~90% dos atletas inscritos no evento.
    if (random() > 0.9) continue;

    const division = await db.division.upsert({
      where: {
        eventId_sex_beltId_ageCategoryId_weightClassId: {
          eventId: event.id,
          sex,
          beltId: belt.id,
          ageCategoryId: ageCategory.id,
          weightClassId: weightClass.id,
        },
      },
      update: {},
      create: {
        eventId: event.id,
        sex,
        beltId: belt.id,
        ageCategoryId: ageCategory.id,
        weightClassId: weightClass.id,
      },
    });

    const absolute = event.offersAbsolute && random() < 0.2;
    const paid = random() < 0.7;
    sequence += 1;
    const amountCents = event.priceCents + (absolute ? (event.absolutePriceCents ?? 0) : 0);

    await db.registration.create({
      data: {
        eventId: event.id,
        athleteId: athlete.id,
        divisionId: division.id,
        registrationNumber: sequence,
        absolute,
        status: paid ? RegistrationStatus.CONFIRMED : RegistrationStatus.PENDING_PAYMENT,
        athleteName: fullName,
        athleteSex: sex,
        beltName: belt.name,
        ageCategoryName: ageCategory.name,
        weightClassName: weightClass.name,
        team,
        payments: {
          create: {
            amountCents,
            status: paid ? PaymentStatus.PAID : PaymentStatus.PENDING,
            paidAt: paid ? new Date() : null,
            expiresAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
          },
        },
      },
    });
  }

  await db.event.update({ where: { id: event.id }, data: { registrationSequence: sequence } });
  return sequence;
}

async function main() {
  // A limpeza vem primeiro: ela remove faixas de teste que não podem ser sorteadas depois.
  await resetSampleData();
  const belts = await seedBelts();
  const adminEmail = await seedAdmin();
  const event = await seedEvent();
  const registrations = await seedAthletesAndRegistrations(event, belts);

  console.log("Seed concluído:");
  console.log(`  • ${belts.length} faixas`);
  console.log(`  • Evento "${event.name}" com ${event.ageCategories.length} categorias de idade e ${event.weightClasses.length} faixas de peso`);
  console.log(`  • ${ATHLETE_COUNT} atletas, ${registrations} inscrições`);
  console.log(`  • Admin: ${adminEmail}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
