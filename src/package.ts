export { default as LOGO } from './logo.js';
import pkg from '../package.json' with { type: 'json' };
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const APP_NAME = capitalize(pkg.name);
export const VERSION = pkg.version;