import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { DepositProvider } from "../generated/prisma/enums.js";
import { SYSTEM_USER_EMAIL, SYSTEM_USER_NAME } from "../server/constants";
import { toStoredCredits } from "../lib/credits";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function main() {
  await prisma.user.upsert({
    where: { email: SYSTEM_USER_EMAIL },
    create: {
      name: SYSTEM_USER_NAME,
      email: SYSTEM_USER_EMAIL,
      isSystem: true,
    },
    update: {
      name: SYSTEM_USER_NAME,
      isSystem: true,
      disabled: false,
    },
  });

  await prisma.currencyRate.upsert({
    where: { code: "NGN" },
    create: {
      code: "NGN",
      creditsPerUnit: 1,
      isActive: true,
    },
    update: {
      creditsPerUnit: 1,
      isActive: true,
    },
  });

  const existingPaystack = await prisma.depositMethod.findFirst({
    where: {
      provider: DepositProvider.paystack,
      fiatCode: "NGN",
    },
  });

  if (existingPaystack) {
    await prisma.depositMethod.update({
      where: { id: existingPaystack.id },
      data: {
        name: "Paystack (NGN)",
        isEnabled: true,
        sortOrder: 0,
        config: { channels: ["card", "bank", "ussd"] },
      },
    });
  } else {
    await prisma.depositMethod.create({
      data: {
        name: "Paystack (NGN)",
        provider: DepositProvider.paystack,
        fiatCode: "NGN",
        isEnabled: true,
        sortOrder: 0,
        config: { channels: ["card", "bank", "ussd"] },
      },
    });
  }

  await prisma.botPrice.upsert({
    where: { id: "spinup" },
    create: {
      id: "spinup",
      creditsPerPeriod: toStoredCredits(10_000),
      periodDays: 30,
    },
    update: {
      creditsPerPeriod: toStoredCredits(10_000),
      periodDays: 30,
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
