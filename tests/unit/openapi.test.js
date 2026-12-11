import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import SwaggerParser from '@apidevtools/swagger-parser';
import { parse } from 'yaml';

const ROOT = process.cwd();
const SPEC_PATH = path.join(ROOT, 'public', 'openapi.yaml');
const API_DIR = path.join(ROOT, 'src', 'app', 'api', 'v1');
const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'];

function loadSpec() {
  return parse(readFileSync(SPEC_PATH, 'utf8'));
}

// Parâmetros reutilizáveis vêm como `{ $ref: '#/components/parameters/GroupId' }`.
function resolveParameter(spec, parameter) {
  if (!parameter.$ref) return parameter;
  return spec.components.parameters[parameter.$ref.split('/').pop()];
}

function findRouteFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return findRouteFiles(full);
    return entry.name === 'route.js' ? [full] : [];
  });
}

// `groups/[groupId]/tasks/route.js` → `/groups/{groupId}/tasks`
function toOpenApiPath(file) {
  const relative = path.relative(API_DIR, path.dirname(file)).split(path.sep).join('/');
  return `/${relative}`.replace(/\[(\w+)\]/g, '{$1}');
}

// Operações registradas nos controllers: um `router.<método>(` por linha (padrão do AGENTS.md).
function operationsFromCode() {
  return findRouteFiles(API_DIR).flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    const methods = [...source.matchAll(/router\.(get|post|put|patch|delete)\(/g)].map(
      (match) => match[1],
    );
    return methods.map((method) => `${method.toUpperCase()} ${toOpenApiPath(file)}`);
  });
}

function operationsFromSpec(spec) {
  return Object.entries(spec.paths ?? {}).flatMap(([route, item]) =>
    HTTP_METHODS.filter((method) => item[method]).map(
      (method) => `${method.toUpperCase()} ${route}`,
    ),
  );
}

describe('OpenAPI (public/openapi.yaml)', () => {
  it('é uma especificação OpenAPI 3.1 válida', async () => {
    const spec = loadSpec();

    expect(spec.openapi).toMatch(/^3\.1\./);
    await expect(SwaggerParser.validate(structuredClone(spec))).resolves.toBeDefined();
  });

  it('documenta todas as operações registradas nos controllers', () => {
    const documented = new Set(operationsFromSpec(loadSpec()));
    const missing = operationsFromCode().filter((operation) => !documented.has(operation));

    expect(missing).toEqual([]);
  });

  it('não documenta operações que não existem nos controllers', () => {
    const inCode = new Set(operationsFromCode());
    const extra = operationsFromSpec(loadSpec()).filter((operation) => !inCode.has(operation));

    expect(extra).toEqual([]);
  });

  it('operações protegidas declaram 401 e as com parâmetro de caminho declaram 404', () => {
    const spec = loadSpec();
    const globalSecurity = spec.security ?? [];
    const problems = [];

    for (const [route, item] of Object.entries(spec.paths)) {
      for (const method of HTTP_METHODS.filter((name) => item[name])) {
        const operation = item[method];
        const security = operation.security ?? globalSecurity;
        const label = `${method.toUpperCase()} ${route}`;
        const protectedByAccessCookie = security.some((entry) => 'accessCookie' in entry);

        if (protectedByAccessCookie && !operation.responses['401']) {
          problems.push(`${label}: falta a resposta 401`);
        }
        if (route.includes('{') && protectedByAccessCookie && !operation.responses['404']) {
          problems.push(`${label}: falta a resposta 404`);
        }
      }
    }

    expect(problems).toEqual([]);
  });

  it('todo parâmetro de caminho usado na URL está declarado na operação', () => {
    const spec = loadSpec();
    const problems = [];

    for (const [route, item] of Object.entries(spec.paths)) {
      const expected = [...route.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
      const declared = (item.parameters ?? [])
        .map((parameter) => resolveParameter(spec, parameter))
        .filter((parameter) => parameter.in === 'path')
        .map((parameter) => parameter.name);

      for (const name of expected) {
        if (!declared.includes(name)) problems.push(`${route}: parâmetro {${name}} não declarado`);
      }
    }

    expect(problems).toEqual([]);
  });

  it('nenhum schema expõe passwordHash, senha ou token', () => {
    const schemas = loadSpec().components?.schemas ?? {};
    const sensitive = /passwordHash|accessToken|refreshToken|tokenHash/i;
    const leaked = [];

    for (const [name, schema] of Object.entries(schemas)) {
      for (const property of Object.keys(schema.properties ?? {})) {
        if (sensitive.test(property)) leaked.push(`${name}.${property}`);
      }
    }

    expect(leaked).toEqual([]);
  });
});
