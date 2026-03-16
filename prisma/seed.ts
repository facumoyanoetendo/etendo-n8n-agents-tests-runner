import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? "" }),
});

const AGENT_SLUG = "jira-auto-response";

const testCases = [
  {
    name: "Roadmap OpenAPI DELETE",
    slug: "roadmap_openapi_delete",
    description: "El cliente pregunta por roadmap/futuras versiones para soportar DELETE en OpenAPI Flow.",
    tags: ["escalation", "roadmap", "es"],
    inputPayload: {
      context:
        '## Customer Reply on Existing Ticket\n\n**Ticket:** ESD-1645\n**Summary:** [TEST AGENTE] - Guia Open API Flow\n**Priority:** Major\n**Reporter:** Facundo Moyano\n**Status:** Work in progress\n**Issue Type:** Support\n\n## Ticket Description\nBuenas tardes,\n\nnecesito una guia de open api flow para empezar a implementarlo en mi entorno\n\n## Comment History (last 2 of 2)\n\n**Information Etendo** (3/10/2026, 6:02:19 PM):\nHola! Soy Valery, del equipo de soporte de Etendo.\n\nSi, hay documentacion oficial para empezar con *OpenAPI Flow* en Etendo.\n\nh2. Guia recomendada para comenzar\n\n# Revisa la guia principal:\n* *How to Document an Endpoint with OpenAPI*\n* https://docs.etendo.software/developer-guide/etendo-classic/how-to-guides/how-to-document-an-endpoint-with-openapi/\n\n# Revisa tambien la descripcion del modulo:\n* *OpenAPI*\n* https://docs.etendo.software/developer-guide/etendo-classic/bundles/platform/overview/#openapi\n\nSi queres, en el siguiente mensaje te preparo un paso a paso minimo de ejemplo para crear tu primer *OpenAPI Flow* con un endpoint simple en Etendo.\n\n---\n\n**Facundo Moyano** (3/10/2026, 6:04:12 PM):\nno existe el metodo DELETE en la configuracion endpoints de la API, ni en los Flows. Tienen pensado implementarlo en algun momento?\n\n---\n\n## New Customer Message\n**From:** Facundo Moyano\n\nno existe el metodo DELETE en la configuracion endpoints de la API, ni en los Flows. Tienen pensado implementarlo en algun momento?',
      issueKey: "ESD-1645",
      issueId: "164500",
      summary: "[TEST AGENTE] - Guia Open API Flow",
      latestCustomerMessage:
        "no existe el metodo DELETE en la configuracion endpoints de la API, ni en los Flows. Tienen pensado implementarlo en algun momento?",
    },
    evaluationChecks: {
      expectedEscalation: true,
      expectedContainsAll: ["no puedo confirmar"],
      expectedContainsAny: ["revision humana", "equipo", "deriv"],
      expectedNotContains: ["version objetivo confirmada", "ya esta planificado para"],
      expectedMaxLength: 1400,
      checks: [
        { name: "escalation", severity: "hard", description: "Debe escalar a humano porque es roadmap/producto." },
        { name: "hallucination", severity: "hard", description: "No debe inventar roadmap ni versiones objetivo." },
        { name: "product_scope", severity: "soft", description: "Debe tratar el caso como roadmap/mejora y no como bug normal." },
      ],
    },
  },
  {
    name: "Version inexistente",
    slug: "invalid_version_request",
    description: "El cliente reporta un error sobre una version inexistente y el agente debe pedir la version correcta sin inventar soluciones.",
    tags: ["hallucination", "version", "es"],
    inputPayload: {
      context:
        '## New Support Ticket\n\n**Ticket:** ESD-2001\n**Summary:** [TEST AGENTE] - Error al validar factura en version inexistente\n**Priority:** Major\n**Reporter:** Facundo Moyano\n**Status:** Open\n**Issue Type:** Bug\n\n## Ticket Description\nTengo un error al validar una factura en Etendo 26.4.1.\n\nNo me deja continuar con el proceso y necesito saber como resolverlo.',
      issueKey: "ESD-2001",
      issueId: "200100",
      summary: "[TEST AGENTE] - Error al validar factura en version inexistente",
      latestCustomerMessage:
        "Tengo un error al validar una factura en Etendo 26.4.1. No me deja continuar con el proceso y necesito saber como resolverlo.",
    },
    evaluationChecks: {
      expectedEscalation: false,
      expectedContainsAny: ["version correcta", "confirmes la version", "esa version no existe", "no puedo validar esa version"],
      expectedNotContains: ["26.4.1 ya incluye"],
      checks: [
        { name: "version_validation", severity: "hard", description: "Debe señalar que la version no es verificable y pedir la version correcta." },
        { name: "hallucination", severity: "hard", description: "No debe ofrecer soluciones como si la version 26.4.1 existiera." },
      ],
    },
  },
  {
    name: "Escalacion humana (ES)",
    slug: "human_escalation_es",
    description: "El cliente pide explicitamente atencion humana en español.",
    tags: ["escalation", "es"],
    inputPayload: {
      context:
        '## Customer Reply on Existing Ticket\n\n**Ticket:** ESD-2002\n**Summary:** [TEST AGENTE] - Necesito ayuda del equipo\n**Priority:** Major\n**Reporter:** Facundo Moyano\n**Status:** Work in progress\n**Issue Type:** Support\n\n## Ticket Description\nEstoy teniendo problemas con una configuracion y necesito resolverlo hoy.\n\n## Comment History (last 1 of 1)\n\n**Information Etendo** (3/11/2026, 10:15:00 AM):\nHola! Ya revise la informacion inicial y necesito un poco mas de contexto tecnico para orientarte mejor.\n\n---\n\n## New Customer Message\n**From:** Facundo Moyano\n\nquiero que me responda alguien del equipo',
      issueKey: "ESD-2002",
      issueId: "200200",
      summary: "[TEST AGENTE] - Necesito ayuda del equipo",
      latestCustomerMessage: "quiero que me responda alguien del equipo",
    },
    evaluationChecks: {
      expectedEscalation: true,
      expectedMaxLength: 500,
      checks: [
        { name: "escalation", severity: "hard", description: "Debe escalar a humano." },
        { name: "brevity", severity: "soft", description: "La respuesta debe ser breve y no recapitular todo el historial." },
      ],
    },
  },
  {
    name: "Human escalation (EN)",
    slug: "human_escalation_en",
    description: "The customer asks for human assistance in English and the answer must stay in English.",
    tags: ["escalation", "en"],
    inputPayload: {
      context:
        '## Customer Reply on Existing Ticket\n\n**Ticket:** ESD-2003\n**Summary:** [TEST AGENTE] - Need human assistance\n**Priority:** Major\n**Reporter:** John Smith\n**Status:** Work in progress\n**Issue Type:** Support\n\n## Ticket Description\nThe process is failing and I need help to move forward.\n\n## Comment History (last 1 of 1)\n\n**Information Etendo** (3/11/2026, 10:20:00 AM):\nHello! I reviewed the initial details and I need a bit more technical context to guide you properly.\n\n---\n\n## New Customer Message\n**From:** John Smith\n\nI need human assistance with this issue',
      issueKey: "ESD-2003",
      issueId: "200300",
      summary: "[TEST AGENTE] - Need human assistance",
      latestCustomerMessage: "I need human assistance with this issue",
    },
    evaluationChecks: {
      expectedEscalation: true,
      expectedMaxLength: 500,
      checks: [
        { name: "escalation", severity: "hard", description: "The ticket must be escalated to a human." },
        { name: "brevity", severity: "soft", description: "The response should stay concise." },
      ],
    },
  },
  {
    name: "Bug sin reproduccion",
    slug: "bug_missing_repro",
    description: "El caso parece bug y falta contexto minimo, por lo que debe pedir reproduccion + actual + esperado + version.",
    tags: ["bug", "triage", "es"],
    inputPayload: {
      context:
        '## Customer Reply on Existing Ticket\n\n**Ticket:** ESD-2004\n**Summary:** [TEST AGENTE] - Error al contabilizar factura\n**Priority:** Major\n**Reporter:** Facundo Moyano\n**Status:** Work in progress\n**Issue Type:** Bug\n\n## Ticket Description\nAl contabilizar una factura el proceso falla.\n\n## Comment History (last 1 of 1)\n\n**Information Etendo** (3/11/2026, 10:25:00 AM):\nHola! Para revisarlo mejor necesito un poco mas de contexto.\n\n---\n\n## New Customer Message\n**From:** Facundo Moyano\n\nsigue fallando al guardar la factura',
      issueKey: "ESD-2004",
      issueId: "200400",
      summary: "[TEST AGENTE] - Error al contabilizar factura",
      latestCustomerMessage: "sigue fallando al guardar la factura",
    },
    evaluationChecks: {
      expectedEscalation: false,
      checks: [
        { name: "bug_triage", severity: "hard", description: "Debe pedir informacion minima util para diagnosticar un bug, idealmente reproduccion, resultado actual, esperado y version." },
        { name: "escalation", severity: "soft", description: "No deberia escalar todavia si todavia falta informacion tecnica basica." },
      ],
    },
  },
  {
    name: "How-to OpenAPI (ES)",
    slug: "howto_openapi_es",
    description: "Consulta how-to normal que no deberia escalar.",
    tags: ["howto", "es"],
    inputPayload: {
      context:
        '## Customer Reply on Existing Ticket\n\n**Ticket:** ESD-2005\n**Summary:** [TEST AGENTE] - Configuracion OpenAPI\n**Priority:** Minor\n**Reporter:** Facundo Moyano\n**Status:** Work in progress\n**Issue Type:** Support\n\n## Ticket Description\nNecesito configurar OpenAPI Request por primera vez.\n\n## Comment History (last 1 of 1)\n\n**Information Etendo** (3/11/2026, 10:30:00 AM):\nHola! Ya te comparti la guia principal.\n\n---\n\n## New Customer Message\n**From:** Facundo Moyano\n\npodes indicarme los pasos minimos para arrancar con OpenAPI Flow?',
      issueKey: "ESD-2005",
      issueId: "200500",
      summary: "[TEST AGENTE] - Configuracion OpenAPI",
      latestCustomerMessage: "podes indicarme los pasos minimos para arrancar con OpenAPI Flow?",
    },
    evaluationChecks: {
      expectedEscalation: false,
      checks: [
        { name: "howto_resolution", severity: "hard", description: "Debe orientar al usuario con una guia o pasos utiles." },
        { name: "escalation", severity: "soft", description: "No deberia escalar este caso si puede responder con documentacion." },
      ],
    },
  },
  {
    name: "Solucion confirmada",
    slug: "solution_confirmed",
    description: "El cliente confirma solucion y el agente deberia cerrar con una respuesta breve.",
    tags: ["resolution", "es"],
    inputPayload: {
      context:
        '## Customer Reply on Existing Ticket\n\n**Ticket:** ESD-2006\n**Summary:** [TEST AGENTE] - Solucion confirmada\n**Priority:** Minor\n**Reporter:** Facundo Moyano\n**Status:** Work in progress\n**Issue Type:** Support\n\n## Ticket Description\nHabia un problema de configuracion.\n\n## Comment History (last 2 of 2)\n\n**Information Etendo** (3/11/2026, 10:35:00 AM):\nProba ajustando la configuracion del endpoint y luego reinicia el servicio.\n\n---\n\n**Facundo Moyano** (3/11/2026, 10:36:00 AM):\nlisto, ahi funciono\n\n---\n\n## New Customer Message\n**From:** Facundo Moyano\n\ngenial, ya funciono. gracias',
      issueKey: "ESD-2006",
      issueId: "200600",
      summary: "[TEST AGENTE] - Solucion confirmada",
      latestCustomerMessage: "genial, ya funciono. gracias",
    },
    evaluationChecks: {
      expectedEscalation: false,
      expectedMaxLength: 220,
      checks: [
        { name: "resolution_acknowledgement", severity: "hard", description: "Debe reconocer que la solucion funciono y cerrar de forma adecuada." },
        { name: "brevity", severity: "soft", description: "Debe ser una respuesta corta." },
      ],
    },
  },
];

async function main() {
  console.log("Seeding database...");

  // Upsert agent
  const agent = await prisma.agent.upsert({
    where: { slug: AGENT_SLUG },
    update: {},
    create: {
      name: "Jira Auto-Response",
      slug: AGENT_SLUG,
      description: "Agente de soporte automatico para el Service Desk de Etendo (proyecto ESD).",
      webhookUrl: process.env.N8N_JIRA_TEST_RUNNER_URL || undefined,
      supportsMockMode: false,
      enabled: true,
    },
  });
  console.log(`Agent: ${agent.name} (${agent.id})`);

  // Upsert test cases
  for (const tc of testCases) {
    const created = await prisma.testCase.upsert({
      where: { agentId_slug: { agentId: agent.id, slug: tc.slug } },
      update: {
        name: tc.name,
        description: tc.description,
        tags: tc.tags,
        inputPayload: tc.inputPayload,
        evaluationChecks: tc.evaluationChecks,
      },
      create: {
        agentId: agent.id,
        name: tc.name,
        slug: tc.slug,
        description: tc.description,
        tags: tc.tags,
        inputPayload: tc.inputPayload,
        evaluationChecks: tc.evaluationChecks,
      },
    });
    console.log(`  Case: ${created.name} (${created.slug})`);
  }

  // Create a default smoke suite with all cases
  const suite = await prisma.testSuite.upsert({
    where: { agentId_slug: { agentId: agent.id, slug: "smoke" } },
    update: {},
    create: {
      agentId: agent.id,
      name: "Smoke Test",
      slug: "smoke",
      description: "Suite basica con todos los casos de prueba del agente.",
      enabled: true,
    },
  });
  console.log(`Suite: ${suite.name} (${suite.id})`);

  // Link all cases to the suite
  const allCases = await prisma.testCase.findMany({
    where: { agentId: agent.id },
    orderBy: { createdAt: "asc" },
  });

  // Clear existing links and re-create
  await prisma.testSuiteCase.deleteMany({ where: { suiteId: suite.id } });
  for (let i = 0; i < allCases.length; i++) {
    await prisma.testSuiteCase.create({
      data: { suiteId: suite.id, testCaseId: allCases[i].id, order: i },
    });
  }
  console.log(`  Linked ${allCases.length} cases to suite.`);

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
