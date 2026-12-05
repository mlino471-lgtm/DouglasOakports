import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { REPAIR_SERVICES_CATALOG } from "@/lib/site";

export const createRepairOrderFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      customerName: z.string().trim().min(2, "Informe seu nome").max(120),
      customerPhone: z.string().trim().min(8, "Informe seu WhatsApp").max(30),
      customerEmail: z.string().trim().email("E-mail inválido").max(160).optional().or(z.literal("")),
      brand: z.string().trim().min(2, "Informe a marca").max(60),
      modelRef: z.string().trim().min(2, "Informe o modelo ou código").max(120),
      services: z.array(z.string().max(80)).min(1, "Selecione pelo menos um serviço").max(20),
      description: z.string().trim().min(5, "Descreva o estado do óculos").max(1500),
      deliveryMode: z.enum(["balcao_rp", "correios"]),
    }),
  )
  .handler(async ({ data }) => {
    const { getDb } = await import("@/server/db.server");
    const { getSessionUser } = await import("@/server/auth.server");
    const { generateProtocolCode, mapRepairRow, newId } = await import(
      "@/server/mappers.server"
    );

    const db = getDb();
    const sessionUser = getSessionUser();

    let estimatedMin = 0;
    let estimatedMax = 0;
    for (const sId of data.services) {
      const spec = REPAIR_SERVICES_CATALOG.find((item) => item.id === sId);
      if (spec) {
        estimatedMin += spec.minPrice;
        estimatedMax += spec.maxPrice;
      }
    }
    if (estimatedMin === 0) {
      estimatedMin = 60;
      estimatedMax = 180;
    }

    const id = newId("rep");
    let code = generateProtocolCode("OS");
    while (db.prepare("SELECT 1 FROM repair_orders WHERE code = ?").get(code)) {
      code = generateProtocolCode("OS");
    }

    db.prepare(
      `INSERT INTO repair_orders (
        id, code, user_id, customer_name, customer_phone, customer_email,
        brand, model_ref, services_json, description, delivery_mode,
        estimated_min, estimated_max, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'recebido')`,
    ).run(
      id,
      code,
      sessionUser?.id ?? null,
      data.customerName,
      data.customerPhone,
      data.customerEmail || null,
      data.brand,
      data.modelRef,
      JSON.stringify(data.services),
      data.description,
      data.deliveryMode,
      estimatedMin,
      estimatedMax,
    );

    const row = db
      .prepare("SELECT * FROM repair_orders WHERE id = ?")
      .get(id) as never;

    return mapRepairRow(row);
  });
