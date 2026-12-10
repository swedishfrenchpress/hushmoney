import { computer } from './computer';
import type { Machine } from './machine';
import { modem } from './modem';
import { payphone } from './payphone';

// The machines a visitor can pick from, in the order they stand on the page. The first is picked until they choose.
export const MACHINES: Machine[] = [payphone, modem, computer];
