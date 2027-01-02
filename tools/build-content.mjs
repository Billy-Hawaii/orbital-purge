#!/usr/bin/env node
import { buildContent } from './content-lib.mjs';

try {
  buildContent();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
