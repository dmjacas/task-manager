// Genera el proyecto SoapUI 5.x (REST) a partir de las operaciones de oas/openapi.yaml.
// Uso: node oas/soapui/build-project.mjs   (escribe task-manager-soapui-project.xml junto a este archivo)
// Ejecutar: testrunner.sh -s"Task Manager" -PbaseUrl=<url> -Ptoken=<token> -j -f reports oas/soapui/task-manager-soapui-project.xml
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
let n = 0;
const id = () => `tm-${String(++n).padStart(4, "0")}`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const SERVICE = "Task Manager API";
const XSI = 'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"';

// Recursos y métodos del OAS (operationId = nombre del método en SoapUI).
const resources = [
  { name: "health", path: "/health", methods: [["getPublicHealth", "GET"]] },
  { name: "me", path: "/api/v1/me", methods: [["getMe", "GET"]] },
  { name: "tasks", path: "/api/v1/tasks", methods: [["listTasks", "GET", ["limit", "cursor"]], ["createTask", "POST"]] },
  { name: "stats", path: "/api/v1/tasks/stats", methods: [["getTaskStats", "GET"]] },
  { name: "task", path: "/api/v1/tasks/{id}", template: "id", methods: [["getTask", "GET"], ["updateTask", "PATCH"], ["deleteTask", "DELETE"]] },
  { name: "complete", path: "/api/v1/tasks/{id}/complete", template: "id", methods: [["completeTask", "POST"]] },
];
const byOp = Object.fromEntries(resources.flatMap((r) => r.methods.map(([op]) => [op, r])));

const param = (name, style) =>
  `<con:parameter><con:name>${name}</con:name><con:style>${style}</con:style><con:type xmlns:xs="http://www.w3.org/2001/XMLSchema">xs:string</con:type>${
    style === "TEMPLATE" ? "<con:required>true</con:required>" : ""
  }</con:parameter>`;

const iface = `
  <con:interface xsi:type="con:RestService" ${XSI} id="${id()}" wadlVersion="http://wadl.dev.java.net/2009/02" name="${SERVICE}" type="rest">
    <con:settings/><con:definitionCache type="TEXT" rootPart=""/>
    <con:endpoints><con:endpoint>\${#Project#baseUrl}</con:endpoint></con:endpoints>
    ${resources
      .map(
        (r) => `<con:resource name="${r.name}" path="${r.path}" id="${id()}">
      <con:settings/><con:parameters>${r.template ? param(r.template, "TEMPLATE") : ""}</con:parameters>
      ${r.methods
        .map(
          ([op, verb, query = []]) => `<con:method name="${op}" method="${verb}" id="${id()}">
        <con:settings/><con:parameters>${query.map((q) => param(q, "QUERY")).join("")}</con:parameters>
        <con:representation type="RESPONSE"><con:mediaType>application/json</con:mediaType><con:status>200 201</con:status></con:representation>
        <con:representation type="FAULT"><con:mediaType>application/problem+json</con:mediaType><con:status>401 404 422 429 500</con:status></con:representation>
        ${verb === "POST" || verb === "PATCH" ? '<con:representation type="REQUEST"><con:mediaType>application/json</con:mediaType></con:representation>' : ""}
      </con:method>`,
        )
        .join("\n      ")}
    </con:resource>`,
      )
      .join("\n    ")}
  </con:interface>`;

const headers = (auth, hasBody) => {
  const entries = [];
  if (auth) entries.push(`<con:entry key="Authorization" value="${esc(auth)}"/>`);
  if (hasBody) entries.push('<con:entry key="Content-Type" value="application/json"/>');
  return esc(`<xml-fragment xmlns:con="http://eviware.com/soapui/config">${entries.join("")}</xml-fragment>`);
};

const assertion = (type, name, config) =>
  `<con:assertion type="${type}" id="${id()}" name="${esc(name)}"><con:configuration>${config}</con:configuration></con:assertion>`;
const status = (codes) => assertion("Valid HTTP Status Codes", `HTTP ${codes}`, `<codes>${codes}</codes>`);
const groovy = (name, script) => assertion("GroovyScriptAssertion", name, `<scriptText>${esc(script.trim())}</scriptText>`);

const JSON_ = "def j = new groovy.json.JsonSlurper().parseText(messageExchange.responseContent)";
const TC = "def tc = messageExchange.modelItem.testStep.testCase";
const problem = (code) =>
  groovy(
    "problem+json (RFC 9457)",
    `
assert messageExchange.responseHeaders['Content-Type'][0].contains('application/problem+json')
${JSON_}
assert j.type && j.title && j.status == ${code}`,
  );
const taskShape = groovy(
  "Task cumple el schema del OAS",
  `
${JSON_}
assert j.keySet() == ['id','title','description','status','createdAt','completedAt'] as Set
assert j.id ==~ /^[0-9A-HJKMNP-TV-Z]{26}$/
assert j.status in ['pending','completed']`,
);

const step = (name, op, { auth = "Bearer ${#Project#token}", body, query = {}, idValue, asserts }) => {
  const r = byOp[op];
  const params = [
    ...(r.template ? [[r.template, idValue ?? "${#TestCase#taskId}"]] : []),
    ...Object.entries(query),
  ];
  return `<con:testStep type="restrequest" name="${esc(name)}" id="${id()}">
        <con:settings/>
        <con:config service="${SERVICE}" resourcePath="${r.path}" methodName="${op}" xsi:type="con:RestRequestStep" ${XSI}>
          <con:restRequest name="${esc(name)}" id="${id()}" mediaType="application/json"${body ? ' postQueryString="false"' : ""}>
            <con:settings><con:setting id="com.eviware.soapui.impl.wsdl.WsdlRequest@request-headers">${headers(auth, !!body)}</con:setting></con:settings>
            <con:endpoint>\${#Project#baseUrl}</con:endpoint>
            <con:request>${body ? esc(JSON.stringify(body)) : ""}</con:request>
            <con:originalUri>\${#Project#baseUrl}${r.path}</con:originalUri>
            ${asserts.join("\n            ")}
            <con:credentials><con:authType>No Authorization</con:authType></con:credentials>
            <con:jmsConfig JMSDeliveryMode="PERSISTENT"/><con:jmsPropertyConfig/>
            <con:parameters>${params.map(([k, v]) => `<entry key="${k}" value="${esc(v)}" xmlns="http://eviware.com/soapui/config"/>`).join("")}</con:parameters>
          </con:restRequest>
        </con:config>
      </con:testStep>`;
};

const testCase = (name, steps, props = []) => `<con:testCase id="${id()}" failOnError="true" failTestCaseOnErrors="true" keepSession="false" maxResults="0" name="${esc(name)}" searchProperties="true">
      <con:settings/>
      ${steps.join("\n      ")}
      <con:properties>${props.map((p) => `<con:property><con:name>${p}</con:name><con:value/></con:property>`).join("")}</con:properties>
    </con:testCase>`;

const suite = `<con:testSuite id="${id()}" name="Task Manager">
    <con:settings/><con:runType>SEQUENTIAL</con:runType>
    ${testCase("Public", [
      step("GET /health", "getPublicHealth", {
        auth: null,
        asserts: [status(200), groovy("body {status: ok}", `${JSON_}\nassert j == [status: 'ok']`)],
      }),
      step("GET /tasks sin token -> 401", "listTasks", { auth: null, asserts: [status(401), problem(401)] }),
      step("GET /tasks token inválido -> 401", "listTasks", { auth: "Bearer not-a-jwt", asserts: [status(401), problem(401)] }),
    ])}
    ${testCase(
      "Tasks lifecycle",
      [
        step("GET /me", "getMe", {
          asserts: [status(200), groovy("perfil con nombre y correo", `${JSON_}\nassert j.keySet() == ['id','name','email','picture'] as Set\nassert j.email.contains('@')`)],
        }),
        step("POST /tasks", "createTask", {
          body: { title: "SoapUI ${=System.currentTimeMillis()}", description: "Creada por el proyecto SoapUI" },
          asserts: [
            status(201),
            taskShape,
            groovy(
              "pending y guarda taskId",
              `${JSON_}\nassert j.status == 'pending' && j.completedAt == null\nassert messageExchange.responseHeaders['Location'][0].contains(j.id)\n${TC}\ntc.setPropertyValue('taskId', j.id)`,
            ),
          ],
        }),
        step("GET /tasks/stats", "getTaskStats", {
          asserts: [
            status(200),
            groovy("total = pending + completed", `${JSON_}\nassert j.keySet() == ['total','pending','completed'] as Set\nassert j.total == j.pending + j.completed\nassert j.pending >= 1`),
          ],
        }),
        step("GET /tasks/{id}", "getTask", {
          asserts: [status(200), taskShape, groovy("es la tarea creada", `${JSON_}\n${TC}\nassert j.id == tc.getPropertyValue('taskId')`)],
        }),
        step("PATCH /tasks/{id}", "updateTask", {
          body: { title: "SoapUI editada" },
          asserts: [status(200), taskShape, groovy("título actualizado", `${JSON_}\nassert j.title == 'SoapUI editada'`)],
        }),
        step("GET /tasks?limit=1", "listTasks", {
          query: { limit: "1" },
          asserts: [
            status(200),
            groovy(
              "TaskList y la más reciente primero",
              `${JSON_}\n${TC}\nassert j.keySet() == ['items','nextCursor','hasMore'] as Set\nassert j.items.size() == 1\nassert j.items[0].id == tc.getPropertyValue('taskId')\nassert j.hasMore == (j.nextCursor != null)`,
            ),
          ],
        }),
        step("POST /tasks/{id}/complete", "completeTask", {
          asserts: [
            status(200),
            taskShape,
            groovy("completed con completedAt", `${JSON_}\nassert j.status == 'completed' && j.completedAt\n${TC}\ntc.setPropertyValue('completedAt', j.completedAt)`),
          ],
        }),
        step("POST /tasks/{id}/complete (idempotente)", "completeTask", {
          asserts: [status(200), groovy("conserva el completedAt original", `${JSON_}\n${TC}\nassert j.completedAt == tc.getPropertyValue('completedAt')`)],
        }),
        step("DELETE /tasks/{id}", "deleteTask", { asserts: [status(204)] }),
        step("GET /tasks/{id} tras borrar -> 404", "getTask", { asserts: [status(404), problem(404)] }),
      ],
      ["taskId", "completedAt"],
    )}
    ${testCase("Validation", [
      step("POST /tasks título vacío -> 422", "createTask", { body: { title: "   " }, asserts: [status(422), problem(422)] }),
      step("POST /tasks título > 120 -> 422", "createTask", { body: { title: "x".repeat(121) }, asserts: [status(422), problem(422)] }),
      step("POST /tasks campo desconocido -> 422", "createTask", { body: { title: "ok", status: "completed" }, asserts: [status(422), problem(422)] }),
      step("GET /tasks?limit=51 -> 422", "listTasks", { query: { limit: "51" }, asserts: [status(422), problem(422)] }),
      step("GET /tasks/{id} id inválido -> 422", "getTask", { idValue: "no-es-ulid", asserts: [status(422), problem(422)] }),
    ])}
    <con:properties/>
  </con:testSuite>`;

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<con:soapui-project id="${id()}" activeEnvironment="Default" name="Task Manager API" resourceRoot="" soapui-version="5.7.2" abortOnError="false" runType="SEQUENTIAL" xmlns:con="http://eviware.com/soapui/config">
  <con:description>Construido desde oas/openapi.yaml. baseUrl y token son propiedades del proyecto (en local: http://localhost:18081 y local-dev-token con AUTH_MODE=dev; en prod: la URL del gateway y un Firebase ID token).</con:description>
  <con:settings/>
  ${iface}
  ${suite}
  <con:properties>
    <con:property><con:name>baseUrl</con:name><con:value>http://localhost:18081</con:value></con:property>
    <con:property><con:name>token</con:name><con:value>local-dev-token</con:value></con:property>
  </con:properties>
  <con:wssContainer/><con:oAuth2ProfileContainer/><con:oAuth1ProfileContainer/>
</con:soapui-project>
`;

writeFileSync(join(here, "task-manager-soapui-project.xml"), xml);
console.log("ok");
