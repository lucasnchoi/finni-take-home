import { db, pool } from "@/db";
import { patientStatusEvents, patients } from "@/db/schema";
import { patientInputSchema, type PatientStatus } from "@/lib/patient-schema";

/** One step in a patient's history: the status they moved to, and how many days ago. */
type HistoryStep = [status: PatientStatus, daysAgo: number];

type SeedPatient = {
  name: [first: string, middle: string | null, last: string];
  dateOfBirth: string;
  address: [line1: string, line2: string | null, city: string, state: string, zip: string];
  /** Oldest first. The last step is the patient's current status. */
  history: HistoryStep[];
};

const MS_PER_DAY = 86_400_000;

// All people and addresses below are fictional.
const SEED_PATIENTS: SeedPatient[] = [
  // Active (22)
  { name: ["Maya", "Rose", "Okafor"], dateOfBirth: "1988-03-14", address: ["418 Alder Street", "Apt 3B", "Portland", "OR", "97205"], history: [["inquiry", 140], ["onboarding", 120], ["active", 90]] },
  { name: ["Liam", null, "Chen"], dateOfBirth: "2001-07-02", address: ["77 Beacon Street", null, "Boston", "MA", "02108"], history: [["inquiry", 60], ["onboarding", 45], ["active", 30]] },
  { name: ["Sofía", "Elena", "Ramírez-Ortiz"], dateOfBirth: "1979-11-23", address: ["1502 Mesa Verde Drive", null, "Santa Fe", "NM", "87505"], history: [["inquiry", 300], ["onboarding", 280], ["active", 250]] },
  { name: ["Declan", null, "O'Connor"], dateOfBirth: "1965-02-08", address: ["9 Harbor Lane", "Unit 4", "Portland", "ME", "04101"], history: [["inquiry", 210], ["onboarding", 200], ["active", 185]] },
  { name: ["Amara", "Ngozi", "Eze"], dateOfBirth: "1993-09-30", address: ["2210 Peachtree Road NE", null, "Atlanta", "GA", "30309-1148"], history: [["inquiry", 75], ["onboarding", 68], ["active", 50]] },
  { name: ["Noah", "James", "Whitfield"], dateOfBirth: "2012-05-19", address: ["34 Larkspur Court", null, "Boise", "ID", "83702"], history: [["inquiry", 110], ["onboarding", 96], ["active", 80]] },
  { name: ["Hana", null, "Kobayashi"], dateOfBirth: "1984-01-27", address: ["601 Pine Street", "Apt 12", "Seattle", "WA", "98101"], history: [["inquiry", 45], ["active", 38]] },
  { name: ["Mateo", "Luis", "Fernández"], dateOfBirth: "1997-06-11", address: ["4821 Cactus Wren Way", null, "Tucson", "AZ", "85718"], history: [["inquiry", 160], ["onboarding", 150], ["active", 131]] },
  { name: ["Eleanor", "Ruth", "Abernathy"], dateOfBirth: "1941-04-03", address: ["12 Orchard Hill Road", null, "Montpelier", "VT", "05602"], history: [["inquiry", 420], ["onboarding", 410], ["active", 395]] },
  { name: ["Kwame", null, "Mensah"], dateOfBirth: "1975-12-15", address: ["890 Lakeshore Drive", "Apt 2201", "Chicago", "IL", "60611"], history: [["inquiry", 500], ["onboarding", 480], ["active", 450], ["churned", 200], ["active", 150]] },
  { name: ["Priya", "Anjali", "Nair"], dateOfBirth: "1990-08-22", address: ["3155 Willow Creek Boulevard", null, "Austin", "TX", "78704"], history: [["inquiry", 33], ["onboarding", 27], ["active", 12]] },
  { name: ["Jean-Luc", null, "Moreau"], dateOfBirth: "1958-10-05", address: ["27 Royal Street", "Apt 2", "New Orleans", "LA", "70116"], history: [["inquiry", 240], ["onboarding", 228], ["active", 215]] },
  { name: ["Zoë", "Marie", "Lindqvist"], dateOfBirth: "2003-03-09", address: ["418 Cedar Avenue", null, "Minneapolis", "MN", "55454"], history: [["inquiry", 52], ["onboarding", 40], ["active", 22]] },
  { name: ["Tariq", "Omar", "Haddad"], dateOfBirth: "1982-07-17", address: ["66 Canal Street", null, "Dearborn", "MI", "48126"], history: [["inquiry", 130], ["onboarding", 119], ["active", 101]] },
  { name: ["Grace", null, "Kim-Sullivan"], dateOfBirth: "1996-12-01", address: ["1409 Vine Street", null, "Denver", "CO", "80206"], history: [["inquiry", 88], ["onboarding", 80], ["active", 64]] },
  { name: ["Benjamin", "Asher", "Goldberg"], dateOfBirth: "1970-05-28", address: ["250 West 85th Street", "Apt 9C", "New York", "NY", "10024"], history: [["inquiry", 365], ["onboarding", 350], ["active", 330]] },
  { name: ["Leilani", "Kehau", "Kahale"], dateOfBirth: "1989-02-14", address: ["73 Kalanianaole Avenue", null, "Hilo", "HI", "96720"], history: [["inquiry", 70], ["onboarding", 59], ["active", 41]] },
  { name: ["Andre", null, "Baptiste"], dateOfBirth: "2008-11-11", address: ["518 Magnolia Street", null, "Savannah", "GA", "31401"], history: [["inquiry", 28], ["onboarding", 19], ["active", 7]] },
  { name: ["Ingrid", "Sofie", "Halvorsen"], dateOfBirth: "1952-06-30", address: ["8 Fjord View Lane", null, "Duluth", "MN", "55802"], history: [["inquiry", 190], ["onboarding", 176], ["active", 160]] },
  { name: ["D'Angelo", "Marcus", "Reed"], dateOfBirth: "1999-04-25", address: ["3307 Euclid Avenue", null, "Cleveland", "OH", "44115"], history: [["inquiry", 99], ["onboarding", 92], ["active", 77]] },
  { name: ["Mei", "Lin", "Zhao"], dateOfBirth: "1986-09-08", address: ["1120 Grant Avenue", null, "San Francisco", "CA", "94133"], history: [["inquiry", 21], ["onboarding", 16], ["active", 4]] },
  { name: ["Santiago", null, "Vargas"], dateOfBirth: "1947-01-19", address: ["205 Camino del Sol", null, "El Paso", "TX", "79901"], history: [["inquiry", 280], ["onboarding", 266], ["active", 249]] },

  // Inquiry (9)
  { name: ["Olivia", "Jane", "Hartley"], dateOfBirth: "1994-10-13", address: ["15 Maple Street", null, "Burlington", "VT", "05401"], history: [["inquiry", 3]] },
  { name: ["Rahul", null, "Desai"], dateOfBirth: "1981-03-02", address: ["742 Evergreen Terrace", null, "Springfield", "IL", "62704"], history: [["inquiry", 8]] },
  { name: ["Chloé", null, "Dubois"], dateOfBirth: "2015-08-07", address: ["19 Bayou Road", null, "Lafayette", "LA", "70501"], history: [["inquiry", 1]] },
  { name: ["Marcus", "Elijah", "Thompson"], dateOfBirth: "1968-12-24", address: ["4400 Massachusetts Avenue NW", null, "Washington", "DC", "20016"], history: [["inquiry", 12]] },
  { name: ["Aiyana", "Rose", "Begay"], dateOfBirth: "2000-02-29", address: ["310 Red Rock Road", null, "Flagstaff", "AZ", "86001"], history: [["inquiry", 5]] },
  { name: ["Henrik", null, "Sørensen"], dateOfBirth: "1977-07-04", address: ["58 Harbor View Drive", null, "Anchorage", "AK", "99501"], history: [["inquiry", 20]] },
  { name: ["Fatima", "Zahra", "El-Amin"], dateOfBirth: "1991-05-16", address: ["921 Girard Avenue", null, "Philadelphia", "PA", "19123"], history: [["inquiry", 2]] },
  { name: ["Wyatt", "Cole", "Jennings"], dateOfBirth: "1985-09-21", address: ["7 Prairie Wind Road", null, "Cheyenne", "WY", "82001"], history: [["inquiry", 15]] },
  { name: ["Nia", null, "Okonkwo"], dateOfBirth: "2006-01-30", address: ["2600 Biscayne Boulevard", "Apt 1504", "Miami", "FL", "33137"], history: [["inquiry", 0]] },

  // Onboarding (6)
  { name: ["Isabella", "Carmen", "Rossi"], dateOfBirth: "1992-04-18", address: ["133 Federal Hill Road", null, "Providence", "RI", "02903"], history: [["inquiry", 25], ["onboarding", 10]] },
  { name: ["Thabo", null, "Nkosi"], dateOfBirth: "1973-08-29", address: ["5 Riverfront Plaza", null, "Louisville", "KY", "40202"], history: [["inquiry", 18], ["onboarding", 6]] },
  { name: ["Emily", "Grace", "O'Malley"], dateOfBirth: "1998-11-05", address: ["61 Elm Street", null, "Hoboken", "NJ", "07030-5601"], history: [["inquiry", 30], ["onboarding", 14]] },
  { name: ["Hiroshi", "Ken", "Tanaka"], dateOfBirth: "1960-03-12", address: ["2045 Kalakaua Avenue", "Apt 7", "Honolulu", "HI", "96815"], history: [["inquiry", 9], ["onboarding", 2]] },
  { name: ["Camila", null, "Souza"], dateOfBirth: "2010-06-23", address: ["874 Ocean Drive", null, "Charleston", "SC", "29401"], history: [["inquiry", 40], ["onboarding", 21]] },
  { name: ["Aleksander", "Jan", "Nowak"], dateOfBirth: "1987-12-09", address: ["1600 Lincoln Avenue", null, "Milwaukee", "WI", "53204"], history: [["inquiry", 12], ["onboarding", 4]] },

  // Churned (5)
  { name: ["Ruth", "Ann", "Blackwood"], dateOfBirth: "1939-09-14", address: ["44 Quarry Road", null, "Concord", "NH", "03301"], history: [["inquiry", 400], ["onboarding", 380], ["active", 350], ["churned", 60]] },
  { name: ["Javier", null, "Morales"], dateOfBirth: "1983-05-06", address: ["1287 Sunset Boulevard", null, "Los Angeles", "CA", "90026"], history: [["inquiry", 200], ["onboarding", 190], ["churned", 150]] },
  { name: ["Siobhán", "Clare", "Gallagher"], dateOfBirth: "1995-07-31", address: ["300 Summit Avenue", null, "St. Paul", "MN", "55102"], history: [["inquiry", 260], ["onboarding", 240], ["active", 210], ["churned", 20]] },
  { name: ["Darnell", null, "Washington"], dateOfBirth: "1971-02-17", address: ["915 Beale Street", null, "Memphis", "TN", "38103"], history: [["inquiry", 90], ["churned", 70]] },
  { name: ["Yuki", "Aiko", "Sato"], dateOfBirth: "2002-10-10", address: ["48 Cherry Blossom Lane", null, "Salem", "OR", "97301"], history: [["inquiry", 320], ["onboarding", 300], ["active", 270], ["churned", 100]] },
];

function toRows(seed: SeedPatient, now: number) {
  const steps = seed.history.map(([status, daysAgo]) => ({
    status,
    at: new Date(now - daysAgo * MS_PER_DAY),
  }));
  const first = steps.at(0);
  const last = steps.at(-1);
  if (!first || !last) {
    throw new Error(`Seed patient ${seed.name.join(" ")} has no history`);
  }

  const [first_name, middle_name, last_name] = seed.name;
  const [address_line1, address_line2, city, state, zip_code] = seed.address;
  // The same schema the API uses, so the seed can never hold data the app would reject.
  const input = patientInputSchema.parse({
    first_name,
    middle_name,
    last_name,
    date_of_birth: seed.dateOfBirth,
    status: last.status,
    address_line1,
    address_line2,
    city,
    state,
    zip_code,
  });

  return {
    patient: {
      firstName: input.first_name,
      middleName: input.middle_name,
      lastName: input.last_name,
      dateOfBirth: input.date_of_birth,
      status: input.status,
      addressLine1: input.address_line1,
      addressLine2: input.address_line2,
      city: input.city,
      state: input.state,
      zipCode: input.zip_code,
      createdAt: first.at,
      updatedAt: last.at,
    },
    events: steps.map((step, index) => ({
      fromStatus: steps[index - 1]?.status ?? null,
      toStatus: step.status,
      changedAt: step.at,
    })),
  };
}

async function seed() {
  const now = Date.now();
  const rows = SEED_PATIENTS.map((patient) => toRows(patient, now));

  await db.transaction(async (tx) => {
    // Idempotent: every run starts from empty tables.
    await tx.delete(patientStatusEvents);
    await tx.delete(patients);

    for (const { patient, events } of rows) {
      const [inserted] = await tx.insert(patients).values(patient).returning({ id: patients.id });
      if (!inserted) throw new Error("Insert returned no row");
      await tx
        .insert(patientStatusEvents)
        .values(events.map((event) => ({ ...event, patientId: inserted.id })));
    }
  });

  console.log(`Seeded ${rows.length} patients.`);
}

seed()
  .catch((error: unknown) => {
    console.error("Seed failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
