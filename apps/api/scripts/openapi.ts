import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { openApiDocument } from '../src/openapi.ts';

const target = fileURLToPath(new URL('../../../docs/openapi.yaml', import.meta.url));

await writeFile(target, stringify(openApiDocument));
console.log(`wrote ${target}`);
