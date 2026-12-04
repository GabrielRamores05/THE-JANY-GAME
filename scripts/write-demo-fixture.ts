import fs from 'node:fs';
import { demoPackage } from '../fixtures/demoProject.ts';
fs.writeFileSync('fixtures/demo-rosa-60.project.json', JSON.stringify(demoPackage(), null, 2));
console.log('wrote fixtures/demo-rosa-60.project.json');
