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
// SoapUI always sends Content-Type: application/json on POST/DELETE, and Fastify answers 400 to an
// empty JSON body (same rule the front and e2e-local.sh follow), so complete/delete send {}, which the gateway ignores.
// Native assertions only: SoapUI 5.7.2 bundles a Groovy that cannot compile scripts on Java 21+
// ("Unsupported class file major version 65"), so no GroovyScriptAssertion and no ${=...} expansions.
const status = (codes) => assertion("Valid HTTP Status Codes", `HTTP ${codes}`, `<codes>${codes}</codes>`);
const jsonEq = (path, value, name = `${path} = ${value}`) =>
  assertion(
    "JsonPath Match",
    name,
    `<path>${esc(path)}</path><content>${esc(String(value))}</content><allowWildcards>false</allowWildcards><ignoreNamspaceDifferences>false</ignoreNamspaceDifferences><ignoreComments>false</ignoreComments>`,
  );
const jsonHas = (path) =>
  assertion(
    "JsonPath Existence Match",
    `${path} existe`,
    `<path>${esc(path)}</path><content>true</content><allowWildcards>false</allowWildcards><ignoreNamspaceDifferences>false</ignoreNamspaceDifferences><ignoreComments>false</ignoreComments>`,
  );
const contains = (token, name) =>
  assertion("Simple Contains", name, `<token>${esc(token)}</token><ignoreCase>false</ignoreCase><useRegEx>false</useRegEx>`);

// RFC 9457 body: type + title + matching status.
const problem = (code) => [jsonHas("$.type"), jsonHas("$.title"), jsonEq("$.status", code)];
const taskShape = ["$.id", "$.title", "$.description", "$.status", "$.createdAt"].map(jsonHas);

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
            ${asserts.flat().join("\n            ")}
            <con:credentials><con:authType>No Authorization</con:authType></con:credentials>
            <con:jmsConfig JMSDeliveryMode="PERSISTENT"/><con:jmsPropertyConfig/>
            <con:parameters>${params.map(([k, v]) => `<entry key="${k}" value="${esc(v)}" xmlns="http://eviware.com/soapui/config"/>`).join("")}</con:parameters>
          </con:restRequest>
        </con:config>
      </con:testStep>`;
};

// Property Transfer: copies a JSONPath of a previous response into a TestCase property.
const transfer = (sourceStep, path, property) => `<con:testStep type="transfer" name="${esc(`guardar ${property}`)}" id="${id()}">
        <con:settings/>
        <con:config xsi:type="con:PropertyTransfersStep" ${XSI}>
          <con:transfers setNullOnMissingSource="false" transferTextContent="true" failOnError="true" ignoreEmpty="false" transferToAll="false" entitize="false" transferChildNodes="false">
            <con:name>${property}</con:name>
            <con:sourceType>Response</con:sourceType>
            <con:sourceStep>${esc(sourceStep)}</con:sourceStep>
            <con:sourcePath>${esc(path)}</con:sourcePath>
            <con:targetType>${property}</con:targetType>
            <con:targetStep>#TestCase#</con:targetStep>
            <con:targetPath/>
            <con:type>JSONPATH</con:type>
            <con:targetTransferType>XPATH</con:targetTransferType>
            <con:upgraded>true</con:upgraded>
          </con:transfers>
        </con:config>
      </con:testStep>`;

const testCase = (name, steps, props = []) => `<con:testCase id="${id()}" failOnError="true" failTestCaseOnErrors="true" keepSession="false" maxResults="0" name="${esc(name)}" searchProperties="true">
      <con:settings/>
      ${steps.join("\n      ")}
      <con:properties>${props.map((p) => `<con:property><con:name>${p}</con:name><con:value/></con:property>`).join("")}</con:properties>
    </con:testCase>`;

const suite = `<con:testSuite id="${id()}" name="Task Manager">
    <con:settings/><con:runType>SEQUENTIAL</con:runType>
    ${testCase("Public", [
      step("GET /health", "getPublicHealth", { auth: null, asserts: [status(200), jsonEq("$.status", "ok")] }),
      step("GET /tasks sin token -> 401", "listTasks", { auth: null, asserts: [status(401), problem(401)] }),
      step("GET /tasks token inválido -> 401", "listTasks", { auth: "Bearer not-a-jwt", asserts: [status(401), problem(401)] }),
    ])}
    ${testCase(
      "Tasks lifecycle",
      [
        step("GET /me", "getMe", { asserts: [status(200), ["$.id", "$.name", "$.email"].map(jsonHas), contains("@", "email con @")] }),
        step("POST /tasks", "createTask", {
          body: { title: "SoapUI tarea", description: "Creada por el proyecto SoapUI" },
          asserts: [status(201), taskShape, jsonEq("$.status", "pending"), jsonEq("$.title", "SoapUI tarea")],
        }),
        transfer("POST /tasks", "$.id", "taskId"),
        step("GET /tasks/stats", "getTaskStats", {
          asserts: [status(200), ["$.total", "$.pending", "$.completed"].map(jsonHas)],
        }),
        step("GET /tasks/{id}", "getTask", { asserts: [status(200), taskShape, jsonEq("$.id", "${#TestCase#taskId}", "es la tarea creada")] }),
        step("PATCH /tasks/{id}", "updateTask", {
          body: { title: "SoapUI editada" },
          asserts: [status(200), taskShape, jsonEq("$.title", "SoapUI editada")],
        }),
        step("GET /tasks?limit=1", "listTasks", {
          query: { limit: "1" },
          asserts: [status(200), jsonHas("$.hasMore"), jsonEq("$.items[0].id", "${#TestCase#taskId}", "la más reciente primero")],
        }),
        step("POST /tasks/{id}/complete", "completeTask", { body: {}, asserts: [status(200), taskShape, jsonEq("$.status", "completed"), jsonHas("$.completedAt")] }),
        transfer("POST /tasks/{id}/complete", "$.completedAt", "completedAt"),
        step("POST /tasks/{id}/complete (idempotente)", "completeTask", {
          body: {},
          asserts: [status(200), jsonEq("$.completedAt", "${#TestCase#completedAt}", "conserva el completedAt original")],
        }),
        step("DELETE /tasks/{id}", "deleteTask", { body: {}, asserts: [status(204)] }),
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
